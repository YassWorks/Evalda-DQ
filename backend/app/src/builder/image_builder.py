import subprocess
import uuid
import time
from pathlib import Path

from app.src.builder.dockerfile_generator import generate_dockerfile
from app.src.builder.limits import (
    MAX_DOCKER_BUILD_TIME_SEC,
    MAX_DOCKER_IMAGE_SIZE_MB,
)
from app.src.builder.exceptions import (
    DockerBuildError,
    DockerBuildTimeoutError,
    SubmissionTooLargeError,
)



def build_docker_image(
    context_dir: Path,
    dockerfile_path: Path,
    image_tag: str
) -> None:
    
    context_dir = Path(context_dir)
    dockerfile_path = Path(dockerfile_path)
    
    _docker_build(context_dir, dockerfile_path, image_tag)
    _enforce_image_size(image_tag)



def _docker_build(
    context_dir: Path,
    dockerfile_path: Path,
    image_tag: str
) -> None:
    
    start_time = time.time()

    process = subprocess.Popen(
        [
            "docker",
            "build",
            "-t",
            image_tag,
            "-f",
            str(dockerfile_path),
            str(context_dir),
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    try:
        stdout, stderr = process.communicate(
            timeout=MAX_DOCKER_BUILD_TIME_SEC
        )
    except subprocess.TimeoutExpired:
        process.kill()
        raise DockerBuildTimeoutError(
            f"Docker build exceeded {MAX_DOCKER_BUILD_TIME_SEC} seconds"
        )

    duration = time.time() - start_time

    if process.returncode != 0:
        raise DockerBuildError(
            f"Docker build failed:\n{stderr.strip()}"
        )


def _enforce_image_size(image_tag: str) -> None:

    #Ensure Docker image does not exceed size limit
    
    try:
        result = subprocess.run(
            [
                "docker",
                "image",
                "inspect",
                image_tag,
                "--format={{.Size}}",
            ],
            capture_output=True,
            text=True,
            check=True,
        )
    except subprocess.CalledProcessError:
        raise DockerBuildError("Failed to inspect Docker image size")

    size_bytes = int(result.stdout.strip())
    size_mb = size_bytes / (1024 * 1024)

    if size_mb > MAX_DOCKER_IMAGE_SIZE_MB:
        # Cleanup oversized image
        subprocess.run(
            ["docker", "rmi", "-f", image_tag],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        raise SubmissionTooLargeError(
            f"Docker image too large: {size_mb:.2f} MB "
            f"(limit: {MAX_DOCKER_IMAGE_SIZE_MB} MB)"
        )



    def __init__(self, submission_path: Path):
        self.submission_path = submission_path
        self.image_tag = f"dojudge-submission:{uuid.uuid4().hex}"

    def build(self) -> str:
        
        self._generate_dockerfile()
        self._docker_build()
        self._enforce_image_size()
        return self.image_tag


    def _generate_dockerfile(self):
        dockerfile_path = self.submission_path / "Dockerfile"
        generate_dockerfile(dockerfile_path=dockerfile_path)

    def _docker_build(self):
        
        start_time = time.time()

        process = subprocess.Popen(
            [
                "docker",
                "build",
                "-t",
                self.image_tag,
                ".",
            ],
            cwd=self.submission_path,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

        try:
            stdout, stderr = process.communicate(
                timeout=MAX_DOCKER_BUILD_TIME_SEC
            )
        except subprocess.TimeoutExpired:
            process.kill()
            raise DockerBuildTimeoutError(
                f"Docker build exceeded {MAX_DOCKER_BUILD_TIME_SEC} seconds"
            )

        duration = time.time() - start_time

        if process.returncode != 0:
            raise DockerBuildError(
                f"Docker build failed:\n{stderr.strip()}"
            )

    def _enforce_image_size(self):
    
        try:
            result = subprocess.run(
                [
                    "docker",
                    "image",
                    "inspect",
                    self.image_tag,
                    "--format={{.Size}}",
                ],
                capture_output=True,
                text=True,
                check=True,
            )
        except subprocess.CalledProcessError:
            raise DockerBuildError("Failed to inspect Docker image size")

        size_bytes = int(result.stdout.strip())
        size_mb = size_bytes / (1024 * 1024)

        if size_mb > MAX_DOCKER_IMAGE_SIZE_MB:
            # Cleanup oversized image
            subprocess.run(
                ["docker", "rmi", "-f", self.image_tag],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            raise SubmissionTooLargeError(
                f"Docker image too large: {size_mb:.2f} MB "
                f"(limit: {MAX_DOCKER_IMAGE_SIZE_MB} MB)"
            )
