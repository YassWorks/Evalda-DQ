from pathlib import Path


BASE_IMAGE = "python:3.10-slim"


def generate_dockerfile(
    dockerfile_path: Path,
    submission_dir: str = "submission",
    judge_entrypoint: str = "judge_entrypoint.py",
) -> None:

    dockerfile_content = f"""
FROM {BASE_IMAGE}

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PIP_NO_CACHE_DIR=1

RUN adduser --disabled-password --gecos "" judgeuser

WORKDIR /app

COPY {submission_dir}/ /app/submission/

RUN pip install --upgrade pip \\
    && pip install --no-cache-dir -r /app/submission/requirements.txt

COPY {judge_entrypoint} /app/{judge_entrypoint}

RUN chown -R judgeuser:judgeuser /app

USER judgeuser

ENTRYPOINT ["python", "/app/{judge_entrypoint}"]
""".strip()

    dockerfile_path.write_text(dockerfile_content)
