import json
import os
from pathlib import Path

import docker
from docker.errors import DockerException, ImageNotFound, NotFound

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.scripts import load_script, fill_template
from app.src.services.docker_service import DockerService, get_docker_service

logger = get_logger(__name__)

_JUDGE_FAIL_PREFIX = "[JUDGE FAIL]"


class JudgeContainerError(Exception):
    """Raised when a phase fails in a way the user should see."""

    def __init__(self, phase: str, message: str):
        self.phase = phase
        self.message = message
        super().__init__(f"[{phase}] {message}")


class JudgeService:
    """
    Orchestrates the 3-phase judging pipeline for a single job.
    Coordinates container execution for extraction, building, and running.

    Phase A -- Extractor: securely unzips submission, validates requirements.txt.
    Phase B -- Builder:   installs user dependencies with uv.
    Phase C -- Runner:    executes the judge script in a locked-down sandbox.
    """

    def __init__(self):
        self._client: docker.DockerClient | None = None
        self._job_networks: dict[str, str] = {}  # job_id -> network_name

    @property
    def client(self) -> docker.DockerClient:
        if self._client is None:
            self._client = docker.from_env()
        return self._client

    # ------------------------------------------------------------------
    # Per-job network isolation
    # ------------------------------------------------------------------

    def _create_job_network(self, job_id: str) -> str:
        """Create an isolated network for the Builder phase of this job."""
        network_name = f"dqjudge-net-{job_id}"
        try:
            self.client.networks.create(
                network_name,
                driver="bridge",
                internal=False,  # needs outbound for pip
                labels={"dqjudge": "ephemeral", "job_id": job_id},
            )
            self._job_networks[job_id] = network_name
            logger.debug(f"[{job_id}] Created isolated network '{network_name}'")
            return network_name
        except DockerException as exc:
            logger.error(f"[{job_id}] Failed to create network: {exc}")
            raise

    def _remove_job_network(self, job_id: str):
        """Remove the ephemeral network for this job."""
        network_name = self._job_networks.pop(job_id, None)
        if not network_name:
            return
        try:
            net = self.client.networks.get(network_name)
            net.remove()
            logger.debug(f"[{job_id}] Removed network '{network_name}'")
        except NotFound:
            pass
        except Exception as exc:
            logger.warning(f"[{job_id}] Failed to remove network: {exc}")

    # ------------------------------------------------------------------
    # Image helpers
    # ------------------------------------------------------------------

    def _ensure_judge_image(self):
        """Build the judge image if it doesn't already exist."""
        image_name = settings.JUDGE_IMAGE_NAME
        try:
            self.client.images.get(image_name)
        except ImageNotFound:
            logger.info(f"Building judge image '{image_name}'...")
            judge_dir = Path(__file__).resolve().parent.parent.parent.parent / "judge"
            self.client.images.build(path=str(judge_dir), tag=image_name, rm=True)
            logger.info(f"Judge image '{image_name}' built successfully.")
        except DockerException as exc:
            logger.error(f"Docker daemon unavailable: {exc}")
            raise

    def _ensure_extractor_image(self):
        """Pull the extractor image if it doesn't already exist."""
        image_name = settings.EXTRACTOR_IMAGE_NAME
        try:
            self.client.images.get(image_name)
        except ImageNotFound:
            logger.info(f"Pulling extractor image '{image_name}'...")
            self.client.images.pull(image_name)
            logger.info(f"Extractor image '{image_name}' pulled successfully.")
        except DockerException as exc:
            logger.error(f"Docker daemon unavailable: {exc}")
            raise

    # ------------------------------------------------------------------
    # Volume mount helper
    # ------------------------------------------------------------------

    @staticmethod
    def _get_volume_mount(read_only: bool = False) -> dict:
        """
        Returns the volume spec for mounting the shared tmpfs volume.
        The container commands must be aware of the job_id subdirectory structure.
        """
        mode = "ro" if read_only else "rw"
        return {
            settings.JUDGING_VOLUME_NAME: {
                "bind": settings.JUDGING_BASE_DIR_CONTAINER,
                "mode": mode,
            }
        }

    # ------------------------------------------------------------------
    # Phase A -- Extractor
    # ------------------------------------------------------------------

    def run_extractor(self, job_id: str) -> str:
        """
        Securely unzip submission.zip inside a container with network=none.
        Returns the contents of requirements.txt on success.
        Raises JudgeContainerError on failure.
        """
        submission_zip = "/sandbox/submission.zip"
        code_dir = "/sandbox/code"
        req_file = f"{code_dir}/requirements.txt"

        script_template = load_script("extractor.py")
        python_script = fill_template(
            script_template,
            submission_zip=submission_zip,
            code_dir=code_dir,
            req_file=req_file,
        )
        command = ["python", "-c", python_script]

        self._ensure_extractor_image()

        container = None
        try:
            volumes = self._get_volume_mount(job_id, read_only=False)

            container = self.docker.run_container(
                image=settings.EXTRACTOR_IMAGE_NAME,
                command=command,
                name=f"dqjudge-extract-{job_id}",
                volumes=volumes,
                network_mode="none",
                mem_limit=settings.SANDBOX_MEM_LIMIT,
                cpu_quota=settings.SANDBOX_CPU_QUOTA,
                tmpfs={"/tmp": "size=100M,noexec,nosuid,nodev"},
                user=self._container_user,
            )

            result = container.wait(timeout=settings.SANDBOX_TIMEOUT_SECONDS)
            exit_code = result.get("StatusCode", -1)

            stdout_logs = (
                container.logs(stdout=True, stderr=False)
                .decode(errors="replace")
                .strip()
            )
            stderr_logs = (
                container.logs(stdout=False, stderr=True)
                .decode(errors="replace")
                .strip()
            )

            if exit_code != 0:
                reason = self.docker.parse_logs_for_error(
                    stderr_logs, _JUDGE_FAIL_PREFIX, default="Extraction failed."
                )
                raise JudgeContainerError("Extractor", reason)

            logger.info(f"[{job_id}] Extractor passed. requirements.txt captured.")
            return stdout_logs

        except JudgeContainerError:
            raise
        except Exception as exc:
            logger.error(f"[{job_id}] Extractor error: {exc}", exc_info=True)
            raise JudgeContainerError("Extractor", f"Internal error: {exc}")
        finally:
            self.docker.remove_container(container)

    def run_builder(self, job_id: str):
        """
        Install user dependencies from requirements.txt into a libs folder
        using uv inside the judge image (network=bridge, online).
        """
        libs_dir = "/sandbox/libs"
        req_file = "/sandbox/code/requirements.txt"

        script_template = load_script("builder.sh")
        bash_script = fill_template(
            script_template, libs_dir=libs_dir, req_file=req_file
        )

        container = None
        network_name = None
        try:
            self._ensure_judge_image()

            # Create an isolated ephemeral network for this build
            network_name = self._create_job_network(job_id)

            container = self.client.containers.run(
                image=settings.JUDGE_IMAGE_NAME,
                command=["bash", "-c", bash_script],
                name=f"dqjudge-build-{job_id}",
                detach=True,
                network=network_name,
                mem_limit=settings.JUDGE_MEM_LIMIT,
                cpu_quota=settings.JUDGE_CPU_QUOTA,
                tmpfs={"/tmp": "size=200M,noexec,nosuid,nodev"},
                cap_drop=["ALL"],
                cap_add=["NET_RAW"],  # minimal cap needed for pip network access
                security_opt=["no-new-privileges"],
                user="65534:65534",  # nobody:nogroup -- no root in builder
            )

            result = container.wait(timeout=settings.JUDGE_TIMEOUT_SECONDS)
            exit_code = result.get("StatusCode", -1)

            if exit_code != 0:
                stderr_logs = (
                    container.logs(stdout=False, stderr=True)
                    .decode(errors="replace")
                    .strip()
                )
                logger.error(f"[{job_id}] Builder failed:\n{stderr_logs}")
                raise JudgeContainerError(
                    "Builder", "Dependency installation failed. Check requirements.txt."
                )

            logger.info(f"[{job_id}] Builder completed. Dependencies installed.")

        except JudgeContainerError:
            raise
        except Exception as exc:
            logger.error(f"[{job_id}] Builder error: {exc}", exc_info=True)
            raise JudgeContainerError("Builder", f"Internal error: {exc}")
        finally:
            self._remove_container(container, job_id, "Builder")
            self._remove_job_network(job_id)

    # ------------------------------------------------------------------
    # Phase C -- Runner
    # ------------------------------------------------------------------

    def run_runner(self, job_id: str) -> dict:
        """
        Execute the baked-in judge.py inside a locked-down container.
        Returns the parsed JSON verdict dict: {size, accuracy, duration}.
        """
        libs_dir = "/sandbox/libs"
        code_dir = "/sandbox/code"

        container = None
        try:
            self._ensure_judge_image()

            volumes = self._get_volume_mount(job_id, read_only=True)
            volumes[settings.VALID_DATA_HOST_DIR] = {
                "bind": settings.VALID_DATA_RUNNER_DIR,
                "mode": "ro",
            }

            container = self.docker.run_container(
                image=settings.JUDGE_IMAGE_NAME,
                command="python /app/judge.py",
                name=f"dqjudge-run-{job_id}",
                volumes=volumes,
                working_dir=code_dir,
                network_mode="none",
                read_only=True,
                mem_limit=settings.JUDGE_MEM_LIMIT,
                cpu_quota=settings.JUDGE_CPU_QUOTA,
                pids_limit=128,
                volumes=self._get_volume_mount(read_only=True),
                tmpfs={"/tmp": "size=100M,noexec,nosuid,nodev"},
                environment={
                    "PYTHONPATH": f"{libs_dir}:{code_dir}:$PYTHONPATH",
                },
                cap_drop=["ALL"],
                security_opt=["no-new-privileges"],
                user="65534:65534",  # nobody:nogroup -- no root for user code execution
            )

            result = container.wait(timeout=settings.JUDGE_TIMEOUT_SECONDS)
            exit_code = result.get("StatusCode", -1)

            stdout_logs = (
                container.logs(stdout=True, stderr=False)
                .decode(errors="replace")
                .strip()
            )
            stderr_logs = (
                container.logs(stdout=False, stderr=True)
                .decode(errors="replace")
                .strip()
            )

            if exit_code != 0:
                reason = self.docker.parse_logs_for_error(
                    stderr_logs, _JUDGE_FAIL_PREFIX, default="Execution failed."
                )
                raise JudgeContainerError("Runner", reason)

            try:
                verdict = json.loads(stdout_logs)
            except json.JSONDecodeError:
                logger.error(
                    f"[{job_id}] Runner stdout was not valid JSON:\n{stdout_logs}"
                )
                raise JudgeContainerError("Runner", "Judge produced invalid output.")

            logger.info(f"[{job_id}] Runner completed. Verdict: {verdict}")
            return verdict

        except JudgeContainerError:
            raise
        except Exception as exc:
            logger.error(f"[{job_id}] Runner error: {exc}", exc_info=True)
            raise JudgeContainerError("Runner", f"Internal error: {exc}")
        finally:
            self.docker.remove_container(container)

    def _ensure_judge_image(self):
        """Build the judge image if it doesn't already exist."""
        judge_dir = Path(__file__).resolve().parent.parent.parent.parent / "judge"
        self.docker.ensure_image(
            image_name=settings.JUDGE_IMAGE_NAME,
            operation="build",
            build_context=judge_dir,
        )

    def _ensure_extractor_image(self):
        """Pull the extractor image if it doesn't already exist."""
        self.docker.ensure_image(
            image_name=settings.EXTRACTOR_IMAGE_NAME, operation="pull"
        )

    def _get_volume_mount(self, job_id: str, read_only: bool = False) -> dict:
        """
        Returns the volume spec for mounting ONLY this job's directory.
        Uses the actual host volume path to ensure proper bind mounting.
        Provides filesystem isolation between concurrent jobs.
        """
        mode = "ro" if read_only else "rw"
        volume_root = self.docker.get_volume_mountpoint(settings.JUDGING_VOLUME_NAME)
        host_job_dir = f"{volume_root}/{job_id}"
        return {
            host_job_dir: {
                "bind": "/sandbox",
                "mode": mode,
            }
        }


def get_judge_service(
    docker_service: DockerService = Depends(get_docker_service),
) -> JudgeService:
    """Dependency provider for JudgeService."""
    return JudgeService(docker_service)
