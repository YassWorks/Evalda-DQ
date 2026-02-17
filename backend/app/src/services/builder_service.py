from pathlib import Path

from fastapi import Depends

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.docker_service import DockerService, get_docker_service

logger = get_logger(__name__)


class BuilderService:
    """
    Handles security validation sandbox for uploaded submissions.
    Runs a lightweight container to verify zip file safety before storage.
    """

    def __init__(self, docker_service: DockerService):
        self.docker = docker_service

    def ensure_sandbox_image(self):
        """Ensure the sandbox image is available, building it if necessary."""
        sandbox_dir = Path(__file__).resolve().parent.parent.parent.parent / "sandbox"
        self.docker.ensure_image(
            image_name=settings.SANDBOX_IMAGE_NAME,
            operation="build",
            build_context=sandbox_dir,
        )

    def run_security_container(self, sub_id: str):
        """
        Run Docker container for security checks and block until it finishes.
        Mounts only this submission's directory for filesystem isolation.
        Returns the container object for log inspection.
        """
        volume_root = self.docker.get_volume_mountpoint(
            settings.SUBMISSIONS_VOLUME_NAME
        )
        host_submission_dir = f"{volume_root}/{sub_id}"
        container_file_path = "/input/submission.zip"

        volumes = {
            host_submission_dir: {
                "bind": "/input",
                "mode": "ro",
            },
        }

        container = self.docker.run_container(
            image=settings.SANDBOX_IMAGE_NAME,
            command=[container_file_path],
            name=f"dqjudge-{sub_id}",
            volumes=volumes,
            network_mode="none",
            mem_limit=settings.SANDBOX_MEM_LIMIT,
            cpu_quota=settings.SANDBOX_CPU_QUOTA,
            read_only=True,
            pids_limit=64,
            tmpfs={"/tmp": "rw,noexec,nosuid,nodev,size=10m"},
        )

        container.wait()
        return container


def get_builder_service(
    docker_service: DockerService = Depends(get_docker_service),
) -> BuilderService:
    """Dependency provider for BuilderService."""
    return BuilderService(docker_service)

