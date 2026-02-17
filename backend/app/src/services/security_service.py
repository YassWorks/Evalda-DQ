import asyncio
import errno
import shutil
from pathlib import Path

from fastapi import Depends, HTTPException, UploadFile

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.builder_service import BuilderService, get_builder_service
from app.src.services.docker_service import DockerService, get_docker_service

logger = get_logger(__name__)

_SECURITY_CHECK_PREFIX = "[SECURITY FAIL]"


class SecurityCheckError(HTTPException):
    def __init__(self, reason: str):
        super().__init__(status_code=400, detail=f"Security check failed: {reason}")


class SecurityService:
    """
    Orchestrates security validation workflow for uploaded submissions.
    Handles file streaming, sandbox execution, and cleanup.
    """

    def __init__(self, builder_service: BuilderService, docker_service: DockerService):
        self.builder_service = builder_service
        self.docker = docker_service

    async def handle_upload_stream(self, file: UploadFile, sub_id: str) -> Path:
        """Stream upload to disk. Returns path to the FILE."""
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
        self.builder_service.ensure_sandbox_image()

        tmp_path = None
        submission_dir = None
        container = None

        try:
            tmp_path = await self.handle_upload_stream(file, sub_id)
            submission_dir = tmp_path.parent

            try:
                container = await asyncio.wait_for(
                    asyncio.to_thread(
                        self.builder_service.run_security_container,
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
                reason = self.docker.parse_logs_for_error(
                    logs,
                    _SECURITY_CHECK_PREFIX,
                    default="Validation failed. Please try again or contact us.",
                )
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

    def _cleanup(self, container, submission_dir: Path | None, sub_id: str):
        """Clean up Docker container and temporary files."""
        if container:
            try:
                self.docker.remove_container(container)
                logger.debug(f"[{sub_id}] Removed container")
            except Exception as e:
                logger.error(f"[{sub_id}] Failed to remove container: {e}")

        if submission_dir and submission_dir.exists():
            try:
                shutil.rmtree(submission_dir, ignore_errors=False)
                logger.info(f"[{sub_id}] Cleaned up temp dir {submission_dir}")
            except Exception as e:
                logger.error(
                    f"[{sub_id}] Failed to cleanup temp dir: {e}", exc_info=True
                )


def get_security_service(
    builder_service: BuilderService = Depends(get_builder_service),
    docker_service: DockerService = Depends(get_docker_service),
) -> SecurityService:
    """Dependency provider for SecurityService."""
    return SecurityService(builder_service, docker_service)
