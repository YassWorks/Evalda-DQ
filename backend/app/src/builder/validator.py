import ast
import os
from pathlib import Path
from typing import Set

from app.src.builder.limits import (
    MAX_SUBMISSION_SIZE_MB,
    MAX_FILE_COUNT,
    ALLOWED_EXTENSIONS,
)
from app.src.builder.exceptions import InvalidSubmissionError


REQUIRED_FILES = {
    "solution.py",
    "requirements.txt",
}

REQUIRED_FUNCTIONS = {
    "preprocess",
    "load_model",
    "predict",
    "run",
}


#Perform static validation on an extracted submission directory

def validate_submission(submission_path: Path) -> None:
    
    _validate_path(submission_path)
    _validate_files_exist(submission_path)
    _validate_submission_size(submission_path)
    _validate_file_count(submission_path)
    _validate_extensions(submission_path)
    _validate_solution_api(submission_path / "solution.py")


# -------------------------
# Validation steps
# -------------------------

def _validate_path(path: Path) -> None:
    if not path.exists() or not path.is_dir():
        raise InvalidSubmissionError("Submission path does not exist or is not a directory")


def _validate_files_exist(path: Path) -> None:
    existing = {p.name for p in path.iterdir() if p.is_file()}
    missing = REQUIRED_FILES - existing

    if missing:
        raise InvalidSubmissionError(
            f"Missing required files: {', '.join(sorted(missing))}"
        )


def _validate_submission_size(path: Path) -> None:
    total_bytes = 0

    for root, _, files in os.walk(path):
        for file in files:
            fp = Path(root) / file
            total_bytes += fp.stat().st_size

    total_mb = total_bytes / (1024 * 1024)

    if total_mb > MAX_SUBMISSION_SIZE_MB:
        raise InvalidSubmissionError(
            f"Submission too large: {total_mb:.2f} MB "
            f"(max {MAX_SUBMISSION_SIZE_MB} MB)"
        )


def _validate_file_count(path: Path) -> None:
    count = sum(1 for _ in path.rglob("*") if _.is_file())

    if count > MAX_FILE_COUNT:
        raise InvalidSubmissionError(
            f"Too many files in submission: {count} "
            f"(max {MAX_FILE_COUNT})"
        )


def _validate_extensions(path: Path) -> None:
    for file in path.rglob("*"):
        if file.is_file():
            if file.suffix and file.suffix not in ALLOWED_EXTENSIONS:
                raise InvalidSubmissionError(
                    f"Forbidden file extension: {file.suffix} ({file.name})"
                )


def _validate_solution_api(solution_path: Path) -> None:

    #Ensure solution.py defines required functions without executing code.
    
    try:
        source = solution_path.read_text()
        tree = ast.parse(source)
    except Exception as exc:
        raise InvalidSubmissionError(f"Invalid Python syntax in solution.py: {exc}")

    defined_functions: Set[str] = {
        node.name
        for node in ast.walk(tree)
        if isinstance(node, ast.FunctionDef)
    }

    missing = REQUIRED_FUNCTIONS - defined_functions

    if missing:
        raise InvalidSubmissionError(
            f"solution.py missing required functions: "
            f"{', '.join(sorted(missing))}"
        )

    _validate_run_signature(tree)


def _validate_run_signature(tree: ast.AST) -> None:
    #Ensure run(df) has exactly one positional argument.
    
    for node in ast.walk(tree):
        if isinstance(node, ast.FunctionDef) and node.name == "run":
            args = node.args.args
            if len(args) != 1:
                raise InvalidSubmissionError(
                    "run() must take exactly one argument: run(df)"
                )
            return

    # Should never reach here because function existence is already checked
    raise InvalidSubmissionError("run() function not found")
