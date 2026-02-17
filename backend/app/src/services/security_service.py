import asyncio
import errno
import shutil
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.builder_service import BuilderService

logger = get_logger(__name__)


_SECURITY_CHECK_PREFIX = "[SECURITY FAIL]"


class SecurityCheckError(HTTPException):
    def __init__(self, reason: str):
        super().__init__(status_code=400, detail=f"Security check failed: {reason}")


class SecurityService:

    def __init__(self):
        self.builder_service = BuilderService()

    async def handle_upload_stream(self, file: UploadFile, sub_id: str) -> Path:
        """Streams upload to disk. Returns path to the FILE."""
        shared_root = Path(settings.SUBMISSIONS_PATH)
        submission_dir = shared_root / sub_id
        tmp_path = submission_dir / "submission.zip"

        try:
            submission_dir.mkdir(parents=True, exist_ok=True)
        except PermissionError as exc:
            logger.error(
                f"[{sub_id}] Shared temp volume is not writable at '{submission_dir}': {exc}"
            )
            raise HTTPException(
                status_code=503,
                detail="Sandbox shared volume is not writable by backend service.",
            )
        await file.seek(0)

        try:
            with open(tmp_path, "wb") as buffer:
                total_size = 0
                while True:
                    chunk = await file.read(settings.CHUNK_SIZE)
                    if not chunk:
                        break
                    total_size += len(chunk)
                    if total_size > settings.MAX_UPLOAD_SIZE:
                        raise HTTPException(413, "File size exceeds limit.")
                    buffer.write(chunk)

            logger.info(f"[{sub_id}] Buffered {total_size} bytes")
            return tmp_path
        except OSError as e:
            if e.errno == errno.ENOSPC:
                logger.error(f"[{sub_id}] tmpfs full during upload stream")
                shutil.rmtree(submission_dir, ignore_errors=True)
                raise HTTPException(
                    503, "Server storage is temporarily full. Try again later."
                )
            shutil.rmtree(submission_dir, ignore_errors=True)
            raise e
        except Exception as e:
            shutil.rmtree(submission_dir, ignore_errors=True)
            raise e

    async def run_security_checks(self, file: UploadFile, sub_id: str):
        """Main entry point for handling a submission's security checks."""
        self.builder_service._ensure_image()

        tmp_path = None
        submission_dir = None
        container = None

        try:
            tmp_path = await self.handle_upload_stream(file, sub_id)

            submission_dir = tmp_path.parent

            # map the submission zip into the container via a volume (see builder_service.run_container)
            container_input_path = f"/sandbox_input/{sub_id}/submission.zip"

            # wrap the blocking Docker call in a thread with a timeout
            try:
                container = await asyncio.wait_for(
                    asyncio.to_thread(
                        self.builder_service.run_container,
                        container_path=container_input_path,
                        sub_id=sub_id,
                    ),
                    timeout=settings.SANDBOX_TIMEOUT_SECONDS,
                )
            except asyncio.TimeoutError:
                logger.error(f"[{sub_id}] Security check timed out.")
                raise SecurityCheckError("Validation timed out.")

            container.reload()
            exit_code = container.attrs["State"]["ExitCode"]

            if exit_code != 0:
                logs = container.logs(stdout=True, stderr=True).decode(errors="replace")
                reason = self._parse_failure_reason(logs)
                raise SecurityCheckError(reason)

            logger.info(f"[{sub_id}] Security check PASSED.")

        except SecurityCheckError:
            raise
        except HTTPException:
            raise
        except Exception as exc:
            logger.error(f"[{sub_id}] Error: {exc}", exc_info=True)
            raise HTTPException(500, "Security check failed internal processing.")
        finally:
            self._cleanup(container, submission_dir, sub_id)

    @staticmethod
    def _parse_failure_reason(logs: str) -> str:
        """Parses container logs to extract a user-friendly failure reason."""
        for line in logs.strip().splitlines():
            if _SECURITY_CHECK_PREFIX in line:
                return line.split(_SECURITY_CHECK_PREFIX)[-1].strip()
        return "Validation failed (Unknown reason)"

    def _cleanup(self, container, submission_dir: Path | None, sub_id: str):
        """Cleans up Docker container and temporary files."""
        # attempt container cleanup first
        if container:
            try:
                self.builder_service.remove_container(container)
                logger.debug(f"[{sub_id}] Removed container")
            except Exception as e:
                logger.error(f"[{sub_id}] Failed to remove container: {e}")

        # attempt directory cleanup
        if submission_dir and submission_dir.exists():
            try:
                shutil.rmtree(submission_dir, ignore_errors=False)
                logger.info(f"[{sub_id}] Cleaned up temp dir {submission_dir}")
            except Exception as e:
                logger.error(
                    f"[{sub_id}] Failed to cleanup temp dir: {e}", exc_info=True
                )
