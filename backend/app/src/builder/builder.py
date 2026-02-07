from pathlib import Path

from app.src.builder.validator import validate_submission
from app.src.builder.dockerfile_generator import generate_dockerfile
from app.src.builder.image_builder import build_docker_image
from app.src.builder.exceptions import BuilderError


def build_submission_image(
    submission_id: str,
    submission_path: str,
    workdir: str = "/tmp/do_judge_builder"
) -> str:
    """
    Orchestrates the build process for a submission.

    Args:
        submission_id: Unique ID of the submission
        submission_path: Path to extracted submission directory
        workdir: Temporary working directory

    Returns:
        Docker image tag (str)

    Raises:
        BuilderError on failure
    """

    submission_path = Path(submission_path)
    workdir = Path(workdir) / submission_id

    try:
        # 1. Validate submission (no execution)
        validate_submission(submission_path)

        # 2. Prepare build context
        workdir.mkdir(parents=True, exist_ok=True)

        # Copy submission files into build context
        build_submission_dir = workdir / "submission"
        if build_submission_dir.exists():
            raise BuilderError("Build directory already exists")

        build_submission_dir.symlink_to(submission_path)

        # 3. Generate Dockerfile
        dockerfile_path = workdir / "Dockerfile"
        generate_dockerfile(
            dockerfile_path=dockerfile_path,
            submission_dir="submission"
        )

        # 4. Build Docker image
        image_tag = f"do-judge-submission:{submission_id}"

        build_docker_image(
            context_dir=workdir,
            dockerfile_path=dockerfile_path,
            image_tag=image_tag
        )

        return image_tag

    except Exception as exc:
        raise BuilderError(f"Builder failed: {exc}") from exc
