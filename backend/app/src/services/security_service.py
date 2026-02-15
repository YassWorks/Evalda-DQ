import asyncio
import shutil
from pathlib import Path

import docker
from docker.errors import DockerException, ImageNotFound
from fastapi import HTTPException, UploadFile

from app.utils.logger import get_logger
from app.src.settings.settings import settings

logger = get_logger(__name__)


class SecurityCheckError(HTTPException):
    def __init__(self, reason: str):
        super().__init__(status_code=400, detail=f"Security check failed: {reason}")


class SecurityService:
    def __init__(self):
        self._client: docker.DockerClient | None = None

    @property
    def client(self) -> docker.DockerClient:
        if self._client is None:
            self._client = docker.from_env()
        return self._client

    def _ensure_image(self):
        try:
            self.client.images.get(settings.SANDBOX_IMAGE_NAME)
        except ImageNotFound:
            logger.info(f"Building sandbox image '{settings.SANDBOX_IMAGE_NAME}'...")
            sandbox_dir = (
                Path(__file__).resolve().parent.parent.parent.parent / "sandbox"
            )
            self.client.images.build(
                path=str(sandbox_dir), tag=settings.SANDBOX_IMAGE_NAME, rm=True
            )
        except DockerException as exc:
            logger.error(f"Docker daemon unavailable for sandbox checks: {exc}")
            raise HTTPException(
                status_code=503,
                detail="Sandbox service is unavailable. Backend cannot access Docker daemon.",
            )

    async def handle_upload_stream(self, file: UploadFile, sub_id: str) -> Path:
        """Streams upload to disk. Returns path to the FILE."""
        shared_root = Path(settings.SHARED_VOL_MOUNT_POINT)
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
        except Exception as e:
            shutil.rmtree(submission_dir, ignore_errors=True)
            raise e

    async def run_security_checks(self, file: UploadFile, sub_id: str):
        self._ensure_image()

        tmp_path = None
        submission_dir = None
        container = None

        try:
            tmp_path = await self.handle_upload_stream(file, sub_id)

            submission_dir = tmp_path.parent

            container_input_path = f"/sandbox_input/{sub_id}/submission.zip"

            # wrap the blocking Docker call in a thread with a timeout
            try:
                container = await asyncio.wait_for(
                    asyncio.to_thread(
                        self._run_container_blocking,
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

    def _run_container_blocking(self, container_path: str, sub_id: str):
        """
        Runs Docker container and blocks until it finishes.
        """
        try:
            container = self.client.containers.run(
                image=settings.SANDBOX_IMAGE_NAME,
                command=[container_path],
                name=f"dqjudge-{sub_id}",
                detach=True,
                network_mode="none",
                read_only=True,
                mem_limit=settings.SANDBOX_MEM_LIMIT,
                cpu_period=settings.CONTAINER_CPU_PERIOD,
                cpu_quota=settings.SANDBOX_CPU_QUOTA,
                pids_limit=64,
                tmpfs={"/tmp": "size=10M,noexec,nosuid,nodev"},
                volumes={
                    settings.SHARED_VOL_NAME: {"bind": "/sandbox_input", "mode": "ro"},
                },
                cap_drop=["ALL"],
                security_opt=["no-new-privileges"],
            )
            container.wait()
            return container
        except DockerException as exc:
            logger.error(f"[{sub_id}] Docker daemon unavailable during sandbox run: {exc}")
            raise HTTPException(
                status_code=503,
                detail="Sandbox service is unavailable. Backend cannot run Docker sandbox.",
            )

    @staticmethod
    def _parse_failure_reason(logs: str) -> str:
        for line in logs.strip().splitlines():
            if "[SECURITY FAIL]" in line:
                return line.split("[SECURITY FAIL]")[-1].strip()
            if "FAIL:" in line:
                return line.split("FAIL:")[-1].strip()
        return "Validation failed (Unknown reason)"

    @staticmethod
    def _cleanup(container, submission_dir: Path | None, sub_id: str):
        if container:
            try:
                container.remove(force=True)
            except Exception:
                pass

        if submission_dir:
            try:
                shutil.rmtree(submission_dir, ignore_errors=True)
                logger.debug(f"[{sub_id}] Cleaned up temp dir {submission_dir}")
            except Exception as e:
                logger.error(f"[{sub_id}] Failed to cleanup temp dir: {e}")
