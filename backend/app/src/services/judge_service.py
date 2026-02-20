import csv
import json
import os
from pathlib import Path

from fastapi import Depends

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.scripts import load_script, fill_template
from app.src.services.docker_service import DockerService, get_docker_service

logger = get_logger(__name__)

# Worker-visible path where valid.csv is mounted (read-only).
_VALID_DATA_WORKER_DIR = "/mnt/valid_data"

_JUDGE_FAIL_PREFIX = "[JUDGE FAIL]"


class JudgeContainerError(Exception):
    """Raised when a phase fails in a way the user should see."""

    def __init__(self, phase: str, message: str):
        self.phase = phase
        self.message = message
        super().__init__(f"[{phase}] {message}")


class JudgeService:
    """
    Orchestrates the judging pipeline for a single job.
    Coordinates container execution for extraction, building, and running.

    Phase A -- Extractor:  securely unzips submission, validates requirements.txt.
    Phase B -- Builder:    installs user dependencies with uv.
    Phase C -- Runner:     executes user code in a sandbox (features only, no labels).
    Phase D -- Scorer:     trusted scoring in the worker (see scorer.py).
    """

    def __init__(self, docker_service: DockerService):
        self.docker = docker_service
        self._container_user = f"{os.getuid()}:{os.getgid()}"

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
        using uv inside the judge image.

        Uses an isolated Docker network that allows outbound internet
        (for PyPI) but blocks access to the host and other containers.
        """
        libs_dir = "/sandbox/libs"
        req_file = "/sandbox/code/requirements.txt"

        script_template = load_script("builder.sh")
        bash_script = fill_template(
            script_template, libs_dir=libs_dir, req_file=req_file
        )

        container = None
        try:
            self._ensure_judge_image()
            builder_network = self.docker.ensure_builder_network()

            volumes = self._get_volume_mount(job_id, read_only=False)

            container = self.docker.run_container(
                image=settings.JUDGE_IMAGE_NAME,
                command=["bash", "-c", bash_script],
                name=f"dqjudge-build-{job_id}",
                volumes=volumes,
                network_mode=builder_network,
                mem_limit=settings.JUDGE_MEM_LIMIT,
                cpu_quota=settings.JUDGE_CPU_QUOTA,
                tmpfs={"/tmp": "size=200M,noexec,nosuid,nodev"},
                user=self._container_user,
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
            self.docker.remove_container(container)

    def prepare_features(self, job_id: str):
        """
        Read valid.csv and write a features-only CSV (without the 'label'
        column) into the job's sandbox directory.  This is the only data
        the runner container will see -- ground-truth labels stay on the
        worker side and are never mounted into any untrusted container.
        """
        valid_csv = Path(_VALID_DATA_WORKER_DIR) / "valid.csv"
        if not valid_csv.exists():
            raise JudgeContainerError(
                "Scorer", f"Validation data not found at {valid_csv}"
            )

        job_dir = Path(settings.JUDGING_PATH) / job_id
        features_csv = job_dir / "features.csv"

        with open(valid_csv, "r", newline="") as src, \
             open(features_csv, "w", newline="") as dst:
            reader = csv.DictReader(src)
            fieldnames = [f for f in (reader.fieldnames or []) if f != "label"]
            writer = csv.DictWriter(dst, fieldnames=fieldnames)
            writer.writeheader()
            for row in reader:
                writer.writerow({k: row[k] for k in fieldnames})

        logger.info(f"[{job_id}] Prepared features.csv ({len(fieldnames)} columns).")

    def run_runner(self, job_id: str):
        """
        Execute the untrusted runner inside a locked-down container.

        The runner only has access to features (no labels).  It writes
        predictions.json and meta.json to /sandbox/.  Scoring is done
        separately by the trusted scorer.
        """
        libs_dir = "/sandbox/libs"
        code_dir = "/sandbox/code"

        container = None
        try:
            self._ensure_judge_image()

            # rw so the runner can write predictions.json + meta.json
            volumes = self._get_volume_mount(job_id, read_only=False)
            # NOTE: we do NOT mount VALID_DATA_HOST_DIR here -- no labels

            container = self.docker.run_container(
                image=settings.JUDGE_IMAGE_NAME,
                command="python /app/runner.py",
                name=f"dqjudge-run-{job_id}",
                volumes=volumes,
                working_dir=code_dir,
                network_mode="none",
                mem_limit=settings.JUDGE_MEM_LIMIT,
                cpu_quota=settings.JUDGE_CPU_QUOTA,
                tmpfs={"/tmp": "size=100M,noexec,nosuid,nodev"},
                environment={
                    "PYTHONPATH": f"{libs_dir}:{code_dir}:$PYTHONPATH",
                },
                user=self._container_user,
            )

            result = container.wait(timeout=settings.JUDGE_TIMEOUT_SECONDS)
            exit_code = result.get("StatusCode", -1)

            if exit_code != 0:
                stderr_logs = (
                    container.logs(stdout=False, stderr=True)
                    .decode(errors="replace")
                    .strip()
                )
                reason = self.docker.parse_logs_for_error(
                    stderr_logs, _JUDGE_FAIL_PREFIX, default="Execution failed."
                )
                raise JudgeContainerError("Runner", reason)

            logger.info(f"[{job_id}] Runner completed. Predictions written.")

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
