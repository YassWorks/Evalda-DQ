from pathlib import Path

import docker
from docker.errors import DockerException
from fastapi import HTTPException

from app.utils.logger import get_logger
from app.src.settings.settings import settings

logger = get_logger(__name__)


class BuilderService:
    """
    Handles Docker operations for sandbox container management.
    This is only used for the security check before storing the .zip file.
    """

    def __init__(self):
        self._client: docker.DockerClient | None = None
        self._volume_mountpoint: str | None = None

    @property
    def client(self) -> docker.DockerClient:
        if self._client is None:
            self._client = docker.from_env()
        return self._client

    def _get_volume_mountpoint(self) -> str:
        """Get the host filesystem path where the submissions volume is mounted."""
        if self._volume_mountpoint is None:
            volume = self.client.volumes.get(settings.SUBMISSIONS_VOLUME_NAME)
            self._volume_mountpoint = volume.attrs["Mountpoint"]
            logger.info(f"Submissions volume mountpoint: {self._volume_mountpoint}")
        return self._volume_mountpoint

    def ensure_image(self):
        """Checks if the sandbox image is available, and builds it if not. Raises 503 if Docker is unavailable."""
        try:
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

    # TODO: change this back
    # def _ensure_image(self):
    #     """Checks if the sandbox image is available, and builds it if not. Raises 503 if Docker is unavailable."""
    #     try:
    #         self.client.images.get(settings.SANDBOX_IMAGE_NAME)
    #     except ImageNotFound:
    #         logger.info(f"Building sandbox image '{settings.SANDBOX_IMAGE_NAME}'...")
    #         sandbox_dir = (
    #             Path(__file__).resolve().parent.parent.parent.parent / "sandbox"
    #         )
    #         self.client.images.build(
    #             path=str(sandbox_dir), tag=settings.SANDBOX_IMAGE_NAME, rm=True
    #         )
    #     except DockerException as exc:
    #         logger.error(f"Docker daemon unavailable for sandbox checks: {exc}")
    #         raise HTTPException(
    #             status_code=503,
    #             detail="Sandbox service is unavailable. Backend cannot access Docker daemon.",
    #         )

    def run_container(self, sub_id: str):
        """
        Runs Docker container for security checks and blocks until it finishes.
        Mounts ONLY this submission's directory for filesystem isolation.
        """
        try:
            # Get the actual host volume path
            volume_root = self._get_volume_mountpoint()
            host_submission_dir = f"{volume_root}/{sub_id}"
            
            # Container sees submission at /input (not /sandbox to avoid shadowing verify.py)
            container_file_path = "/input/submission.zip"
            
            container = self.client.containers.run(
                image=settings.SANDBOX_IMAGE_NAME,
                command=[container_file_path],
                name=f"dqjudge-{sub_id}",
                detach=True,
                network_mode="none",
                read_only=True,
                mem_limit=settings.SANDBOX_MEM_LIMIT,
                cpu_period=settings.CONTAINER_CPU_PERIOD,
                cpu_quota=settings.SANDBOX_CPU_QUOTA,
                pids_limit=64,
                volumes={
                    host_submission_dir: {
                        "bind": "/input",
                        "mode": "ro",
                    },
                },
                tmpfs={
                    "/tmp": "rw,noexec,nosuid,nodev,size=10m",
                },
                cap_drop=["ALL"],
                security_opt=["no-new-privileges"],
            )
            container.wait()
            return container
        
        except DockerException as exc:
            logger.error(
                f"[{sub_id}] Docker daemon unavailable during sandbox run: {exc}"
            )
            raise HTTPException(
                status_code=503,
                detail="Sandbox service is unavailable. Backend cannot run Docker sandbox.",
            )

    @staticmethod
    def remove_container(container):
        """Removes a Docker container."""
        if container:
            try:
                container.remove(force=True)
            except Exception as exc:
                logger.warning(f"Failed to remove container {container.id}: {exc}")
