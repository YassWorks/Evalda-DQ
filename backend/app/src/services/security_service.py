import asyncio
import shutil
import tempfile
from pathlib import Path

import docker
from docker.errors import ImageNotFound, APIError
from fastapi import HTTPException, UploadFile

from app.utils.logger import get_logger
from app.src.settings.settings import settings

logger = get_logger(__name__)

SANDBOX_IMAGE = settings.SANDBOX_IMAGE_NAME
CONTAINER_TIMEOUT = settings.SANDBOX_TIMEOUT_SECONDS
CONTAINER_MEM_LIMIT = settings.SANDBOX_MEM_LIMIT
CONTAINER_CPU_PERIOD = 100_000  # microseconds
CONTAINER_CPU_QUOTA = settings.SANDBOX_CPU_QUOTA


class SecurityCheckError(HTTPException):
    """Raised when a submission fails a security check."""

    def __init__(self, reason: str):
        super().__init__(status_code=400, detail=f"Security check failed: {reason}")


class SecurityService:
    """
    Orchestrates submission security checks inside an isolated Docker container.

    Flow:
      1. Buffer the uploaded file to a tmpfs-backed temp directory.
      2. Spin up a sandboxed container (no network, read-only root, limited
         CPU/RAM) with the file mounted read-only.
      3. Run the verification script and collect the exit code.
      4. Raise SecurityCheckError on failure, pass silently on success.
      5. Always clean up the temp file and force-remove the container.
    """

    def __init__(self):
        self._client: docker.DockerClient | None = None

    @property
    def client(self) -> docker.DockerClient:
        if self._client is None:
            self._client = docker.from_env()
        return self._client

    def _ensure_image(self):
        """Pull or verify the sandbox image exists locally."""
        try:
            self.client.images.get(SANDBOX_IMAGE)
        except ImageNotFound:
            logger.info(f"Sandbox image '{SANDBOX_IMAGE}' not found, building...")
            sandbox_dir = (
                Path(__file__).resolve().parent.parent.parent.parent / "sandbox"
            )
            self.client.images.build(
                path=str(sandbox_dir),
                tag=SANDBOX_IMAGE,
                rm=True,
            )
            logger.info(f"Sandbox image '{SANDBOX_IMAGE}' built successfully.")

    async def handle_upload_stream(self, file: UploadFile, sub_id: str):
        """Handle the upload stream and save it to a temporary file."""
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
                        raise HTTPException(
                            status_code=413,
                            detail=f"File size exceeds the {settings.MAX_UPLOAD_SIZE // (1024*1024)}MB limit.",
                        )
                    buffer.write(chunk)

            logger.info(f"[{sub_id}] Streamed {total_size} bytes to {tmp_path}")
            return tmp_path

        except Exception as e:
            shutil.rmtree(tmp_dir, ignore_errors=True)
            raise e

    async def run_security_checks(self, file: UploadFile, sub_id: str):
        """
        Save the file to a temp location, run the sandbox, and interpret the
        result. Raises SecurityCheckError on failure.
        """
        import time

        start_time = time.time()

        self._ensure_image()

        safe_name = f"{sub_id}.zip"
        tmp_dir = None
        container = None

        try:
            # 1. Buffer file to a temp directory.
            tmp_path = await self.handle_upload_stream(file, sub_id)

            # 2. Run the sandbox container.
            container_path = f"/tmp/{safe_name}"

            logger.info(f"[{sub_id}] Spawning sandbox container...")
            container = await asyncio.to_thread(
                self._run_container,
                host_path=str(tmp_path),
                container_path=container_path,
                sub_id=sub_id,
            )

            # 3. Interpret exit code.
            exit_code = container.attrs["State"]["ExitCode"]
            duration = time.time() - start_time

            if exit_code != 0:
                logs = container.logs(stdout=True, stderr=True).decode(errors="replace")
                reason = self._parse_failure_reason(logs)
                logger.warning(
                    f"[{sub_id}] Security check FAILED in {duration:.2f}s: {reason}"
                )
                raise SecurityCheckError(reason)

            logger.info(f"[{sub_id}] Security checks PASSED in {duration:.2f}s.")

        except SecurityCheckError:
            raise
        except Exception as exc:
            logger.error(
                f"[{sub_id}] Unexpected error during security check: {exc}",
                exc_info=True,
            )
            raise HTTPException(
                status_code=500,
                detail="Internal error during security verification.",
            )
        finally:
            self._cleanup(container, tmp_dir, sub_id)

    def _run_container(self, host_path: str, container_path: str, sub_id: str):
        """
        Synchronous Docker container run (called via asyncio.to_thread).
        Returns the stopped container object.
        """
        logger.debug(f"[{sub_id}] Docker run for image: {SANDBOX_IMAGE}")
        container = self.client.containers.run(
            image=SANDBOX_IMAGE,
            command=[container_path],
            name=f"dqjudge-verify-{sub_id}",
            detach=True,
            network_mode="none",
            read_only=True,
            mem_limit=CONTAINER_MEM_LIMIT,
            cpu_period=CONTAINER_CPU_PERIOD,
            cpu_quota=CONTAINER_CPU_QUOTA,
            pids_limit=32,
            tmpfs={"/tmp": "size=10M,noexec"},
            volumes={
                host_path: {"bind": container_path, "mode": "ro"},
            },
            cap_drop=["ALL"],
            security_opt=["no-new-privileges"],
        )

        try:
            logger.debug(
                f"[{sub_id}] Waiting for container {container.short_id} (timeout={CONTAINER_TIMEOUT}s)"
            )
            container.wait(timeout=CONTAINER_TIMEOUT)
        except Exception as e:
            logger.warning(f"[{sub_id}] Container timed out or error: {e}. Killing.")
            try:
                container.kill()
            except APIError:
                pass

        container.reload()
        return container

    @staticmethod
    def _parse_failure_reason(logs: str) -> str:
        """Extract a human-readable reason from the container stderr."""
        for line in logs.strip().splitlines():
            if line.startswith("[SECURITY FAIL]"):
                return line.removeprefix("[SECURITY FAIL]").strip()
            if line.startswith("FAIL:"):
                return line.removeprefix("FAIL:").strip()
        # fallback
        return logs.strip()[-500:] if logs.strip() else "Unknown failure."

    @staticmethod
    def _cleanup(container, tmp_dir: str | None, sub_id: str):
        """Force-remove the container and temp directory."""
        if container is not None:
            try:
                logger.debug(f"[{sub_id}] Removing container {container.short_id}")
                container.remove(force=True)
            except Exception as exc:
                logger.warning(f"[{sub_id}] Failed to remove container: {exc}")

        if tmp_dir is not None:
            try:
                logger.debug(f"[{sub_id}] Removing temporary directory: {tmp_dir}")
                shutil.rmtree(tmp_dir, ignore_errors=True)
            except Exception as exc:
                logger.warning(f"[{sub_id}] Failed to clean temp dir: {exc}")
