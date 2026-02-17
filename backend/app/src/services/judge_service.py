import json
from pathlib import Path

import docker
from docker.errors import DockerException, ImageNotFound, NotFound

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.scripts import load_script, fill_template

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
    Manages the lifecycle of the three judging containers for a single job.
    Orchestrates the 3-phase judging pipeline using ephemeral Docker containers.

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
        container_base = settings.JUDGING_BASE_DIR_CONTAINER
        job_dir = f"{container_base}/{job_id}"
        submission_zip = f"{job_dir}/submission.zip"
        code_dir = f"{job_dir}/code"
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
            container = self.client.containers.run(
                image=settings.EXTRACTOR_IMAGE_NAME,
                command=command,
                name=f"dqjudge-extract-{job_id}",
                detach=True,
                network_mode="none",
                mem_limit=settings.SANDBOX_MEM_LIMIT,
                cpu_period=settings.CONTAINER_CPU_PERIOD,
                cpu_quota=settings.SANDBOX_CPU_QUOTA,
                volumes=self._get_volume_mount(),
                tmpfs={"/tmp": "size=100M,noexec,nosuid,nodev"},
                cap_drop=["ALL"],
                security_opt=["no-new-privileges"],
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
                reason = self._parse_fail_reason(
                    stderr_logs, default="Extraction failed."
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
            self._remove_container(container, job_id, "Extractor")

    # ------------------------------------------------------------------
    # Phase B -- Builder
    # ------------------------------------------------------------------

    def run_builder(self, job_id: str):
        """
        Install user dependencies from requirements.txt into a libs folder
        using uv inside the judge image (network=bridge, online).
        """
        container_base = settings.JUDGING_BASE_DIR_CONTAINER
        job_dir = f"{container_base}/{job_id}"
        libs_dir = f"{job_dir}/libs"
        req_file = f"{job_dir}/code/requirements.txt"

        script_template = load_script("builder.sh")
        bash_script = fill_template(script_template, libs_dir=libs_dir, req_file=req_file)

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
                cpu_period=settings.CONTAINER_CPU_PERIOD,
                cpu_quota=settings.JUDGE_CPU_QUOTA,
                volumes=self._get_volume_mount(),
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
        container_base = settings.JUDGING_BASE_DIR_CONTAINER
        job_dir = f"{container_base}/{job_id}"
        libs_dir = f"{job_dir}/libs"
        code_dir = f"{job_dir}/code"

        container = None
        try:
            self._ensure_judge_image()

            container = self.client.containers.run(
                image=settings.JUDGE_IMAGE_NAME,
                command="python /app/judge.py",
                name=f"dqjudge-run-{job_id}",
                working_dir=code_dir,
                detach=True,
                network_mode="none",
                read_only=True,
                mem_limit=settings.JUDGE_MEM_LIMIT,
                cpu_period=settings.CONTAINER_CPU_PERIOD,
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
                reason = self._parse_fail_reason(
                    stderr_logs, default="Execution failed."
                )
                raise JudgeContainerError("Runner", reason)

            # --- parse the JSON verdict from stdout ---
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
            self._remove_container(container, job_id, "Runner")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _parse_fail_reason(logs: str, default: str = "Unknown error") -> str:
        """Extract a user-friendly failure reason from container stderr logs."""
        for line in logs.strip().splitlines():
            if _JUDGE_FAIL_PREFIX in line:
                return line.split(_JUDGE_FAIL_PREFIX, 1)[-1].strip()

        # if no prefix found -> return the last non-empty line or the default.
        lines = [l.strip() for l in logs.strip().splitlines() if l.strip()]
        return lines[-1] if lines else default

    @staticmethod
    def _remove_container(container, job_id: str, phase: str):
        """Force-remove a container, swallowing errors."""
        if container is None:
            return
        try:
            container.remove(force=True)
        except Exception as exc:
            logger.warning(f"[{job_id}] Failed to remove {phase} container: {exc}")
