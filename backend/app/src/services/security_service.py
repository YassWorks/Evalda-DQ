import asyncio
import shutil
import tempfile
from pathlib import Path

import docker
from docker.errors import ImageNotFound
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

    async def handle_upload_stream(self, file: UploadFile, sub_id: str) -> Path:
        """Streams upload to disk. Returns path to the FILE."""
        tmp_dir = tempfile.mkdtemp(prefix="dqjudge_verify_")
        tmp_path = Path(tmp_dir) / "submission.zip"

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
            shutil.rmtree(tmp_dir, ignore_errors=True)
            raise e

    async def run_security_checks(self, file: UploadFile, sub_id: str):
        self._ensure_image()

        tmp_path = None
        tmp_dir = None
        container = None

        try:
            tmp_path = await self.handle_upload_stream(file, sub_id)

            tmp_dir = str(tmp_path.parent)

            container_input_path = "/input.zip"

            # wrap the blocking Docker call in a thread with a timeout
            try:
                container = await asyncio.wait_for(
                    asyncio.to_thread(
                        self._run_container_blocking,
                        host_path=str(tmp_path),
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
        except Exception as exc:
            logger.error(f"[{sub_id}] Error: {exc}", exc_info=True)
            raise HTTPException(500, "Security check failed internal processing.")
        finally:
            self._cleanup(container, tmp_dir, sub_id)

    def _run_container_blocking(self, host_path: str, container_path: str, sub_id: str):
        """
        Runs Docker container and blocks until it finishes.
        """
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
                host_path: {"bind": container_path, "mode": "ro"},
            },
            cap_drop=["ALL"],
            security_opt=["no-new-privileges"],
        )
        container.wait()
        return container

    @staticmethod
    def _parse_failure_reason(logs: str) -> str:
        for line in logs.strip().splitlines():
            if "[SECURITY FAIL]" in line:
                return line.split("[SECURITY FAIL]")[-1].strip()
            if "FAIL:" in line:
                return line.split("FAIL:")[-1].strip()
        return "Validation failed (Unknown reason)"

    @staticmethod
    def _cleanup(container, tmp_dir: str | None, sub_id: str):
        if container:
            try:
                container.remove(force=True)
            except Exception:
                pass

        if tmp_dir:
            try:
                shutil.rmtree(tmp_dir, ignore_errors=True)
                logger.debug(f"[{sub_id}] Cleaned up temp dir {tmp_dir}")
            except Exception as e:
                logger.error(f"[{sub_id}] Failed to cleanup temp dir: {e}")
