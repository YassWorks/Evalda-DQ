from pathlib import Path
from typing import Literal

import docker
from docker.errors import DockerException, ImageNotFound
from docker.models.containers import Container
from fastapi import HTTPException

from app.utils.logger import get_logger
from app.src.settings.settings import settings

logger = get_logger(__name__)


# Name of the isolated Docker network used by the builder phase.
# This network has internet access (for PyPI) but blocks traffic to
# the host and other containers on the default bridge.
_BUILDER_NETWORK_NAME = "dqjudge-builder-net"


class DockerService:
    """
    Centralized Docker operations layer.
    Manages Docker client, images, volumes, and container lifecycle.
    """

    def __init__(self):
        self._client: docker.DockerClient | None = None
        self._volume_mountpoints: dict[str, str] = {}

    @property
    def client(self) -> docker.DockerClient:
        if self._client is None:
            self._client = docker.from_env()
        return self._client

    def ensure_builder_network(self) -> str:
        """
        Create (or reuse) an isolated Docker network for the builder phase.
        The network uses 'internal=False' so containers can reach the
        internet (PyPI), but has 'com.docker.network.bridge.enable_icc=false'
        to block inter-container traffic.

        Returns the network name.
        """
        try:
            self.client.networks.get(_BUILDER_NETWORK_NAME)
        except docker.errors.NotFound:
            logger.info(f"Creating isolated builder network '{_BUILDER_NETWORK_NAME}'")
            self.client.networks.create(
                name=_BUILDER_NETWORK_NAME,
                driver="bridge",
                internal=False,  # allow outbound internet (for PyPI)
                options={
                    "com.docker.network.bridge.enable_icc": "false",
                },
            )
        return _BUILDER_NETWORK_NAME

    def get_volume_mountpoint(self, volume_name: str) -> str:
        """Get the host filesystem path where a Docker volume is mounted."""
        if volume_name not in self._volume_mountpoints:
            volume = self.client.volumes.get(volume_name)
            mountpoint = volume.attrs["Mountpoint"]
            self._volume_mountpoints[volume_name] = mountpoint
            logger.info(f"Volume '{volume_name}' mountpoint: {mountpoint}")
        return self._volume_mountpoints[volume_name]

    def ensure_image(
        self,
        image_name: str,
        operation: Literal["build", "pull"],
        build_context: Path | None = None,
    ):
        """
        Ensure a Docker image exists locally.
        If not, either build it from a context or pull it from a registry.
        Raises HTTPException(503) if Docker is unavailable.
        """
        try:
            self.client.images.get(image_name)
        except ImageNotFound:
            if operation == "build":
                if not build_context:
                    raise ValueError(
                        f"build_context required for building image '{image_name}'"
                    )
                logger.info(f"Building image '{image_name}' from {build_context}...")
                self.client.images.build(
                    path=str(build_context), tag=image_name, rm=True
                )
                logger.info(f"Image '{image_name}' built successfully.")
            elif operation == "pull":
                logger.info(f"Pulling image '{image_name}'...")
                self.client.images.pull(image_name)
                logger.info(f"Image '{image_name}' pulled successfully.")
        except DockerException as exc:
            logger.error(f"Docker daemon unavailable for image '{image_name}': {exc}")
            raise HTTPException(
                status_code=503,
                detail="Docker service unavailable. Cannot access Docker daemon.",
            )

    def run_container(
        self,
        image: str,
        command: str | list[str],
        name: str,
        volumes: dict,
        network_mode: str = "none",
        mem_limit: str | None = None,
        cpu_quota: int | None = None,
        tmpfs: dict | None = None,
        environment: dict | None = None,
        working_dir: str | None = None,
        user: str | None = None,
        read_only: bool = False,
        pids_limit: int | None = None,
    ) -> Container:
        """
        Run a Docker container with standardized security constraints.
        Returns the container object after starting it in detached mode.
        Raises HTTPException(503) if Docker is unavailable.
        """
        try:
            container = self.client.containers.run(
                image=image,
                command=command,
                name=name,
                detach=True,
                network_mode=network_mode,
                read_only=read_only,
                mem_limit=mem_limit,
                cpu_period=settings.CONTAINER_CPU_PERIOD,
                cpu_quota=cpu_quota,
                pids_limit=pids_limit,
                volumes=volumes,
                tmpfs=tmpfs or {},
                environment=environment or {},
                working_dir=working_dir,
                user=user,
                cap_drop=["ALL"],
                security_opt=["no-new-privileges"],
            )
            return container
        except DockerException as exc:
            logger.error(
                f"Docker daemon unavailable during container run '{name}': {exc}"
            )
            raise HTTPException(
                status_code=503,
                detail="Docker service unavailable. Cannot run container.",
            )

    @staticmethod
    def remove_container(container: Container | None):
        """Remove a Docker container, swallowing errors."""
        if container is None:
            return
        try:
            container.remove(force=True)
        except Exception as exc:
            logger.warning(f"Failed to remove container {container.id}: {exc}")

    @staticmethod
    def parse_logs_for_error(
        logs: str, prefix: str, default: str = "Unknown error"
    ) -> str:
        """
        Extract a user-friendly error message from container logs.
        Searches for lines containing the specified prefix.
        """
        for line in logs.strip().splitlines():
            if prefix in line:
                return line.split(prefix, 1)[-1].strip()
        return default


def get_docker_service() -> DockerService:
    """Dependency provider for DockerService."""
    return DockerService()
