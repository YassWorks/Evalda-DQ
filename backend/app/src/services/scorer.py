"""Trusted scorer -- runs in the worker process, never executes user code.

Reads predictions written by the untrusted runner container and compares
them against ground-truth labels that were never exposed to user code.
"""

import csv
import json
from pathlib import Path
from typing import Any

from app.utils.logger import get_logger

logger = get_logger(__name__)


def _read_labels(valid_csv_path: str) -> list[Any]:
    """Read the 'label' column from valid.csv."""
    labels: list[Any] = []
    with open(valid_csv_path, "r", newline="") as f:
        reader = csv.DictReader(f)
        if "label" not in (reader.fieldnames or []):
            raise ValueError(f"valid.csv has no 'label' column")
        for row in reader:
            val = row["label"]
            # Try to parse as number for fair comparison
            try:
                val = int(val)
            except (ValueError, TypeError):
                try:
                    val = float(val)
                except (ValueError, TypeError):
                    pass
            labels.append(val)
    return labels


def _coerce_prediction(val: Any) -> Any:
    """Coerce a prediction value to int/float for fair comparison."""
    if isinstance(val, (int, float)):
        try:
            if float(val) == int(val):
                return int(val)
        except (ValueError, OverflowError):
            pass
        return val
    if isinstance(val, str):
        try:
            return int(val)
        except ValueError:
            try:
                return float(val)
            except ValueError:
                return val
    return val


def compute_accuracy(predictions: list[Any], labels: list[Any]) -> float:
    """Compute accuracy as the fraction of correct predictions."""
    if not predictions or not labels:
        return 0.0
    correct = sum(
        _coerce_prediction(p) == l for p, l in zip(predictions, labels)
    )
    return correct / len(labels)


def calculate_score(accuracy: float, size: float, duration: float) -> float:
    """Calculate a score based on accuracy, model size, and prediction duration."""
    size_penalty = max(0.5, 1 - size / 100)
    duration_penalty = max(0.5, 1 - duration / 10)
    return round(accuracy * size_penalty * duration_penalty, 6)


def score_submission(job_dir: str, valid_csv_path: str) -> dict:
    """Score a submission by comparing runner predictions against ground truth.

    Args:
        job_dir: Path to the job's sandbox directory (contains predictions.json, meta.json).
        valid_csv_path: Path to the ground-truth valid.csv (with 'label' column).

    Returns:
        Verdict dict: {size, accuracy, latency, final_score}.
    """
    job_path = Path(job_dir)

    predictions_path = job_path / "predictions.json"
    meta_path = job_path / "meta.json"

    if not predictions_path.exists():
        raise FileNotFoundError(f"predictions.json not found in {job_dir}")
    if not meta_path.exists():
        raise FileNotFoundError(f"meta.json not found in {job_dir}")

    with open(predictions_path, "r") as f:
        predictions = json.load(f)
    with open(meta_path, "r") as f:
        meta = json.load(f)

    size = meta.get("size", 0.0)
    latency = meta.get("latency", 0.0)

    labels = _read_labels(valid_csv_path)

    if len(predictions) != len(labels):
        logger.warning(
            f"Prediction count ({len(predictions)}) != label count ({len(labels)})"
        )

    accuracy = compute_accuracy(predictions, labels)
    final_score = calculate_score(accuracy, size, latency)

    return {
        "size": round(size, 4),
        "accuracy": round(accuracy, 6),
        "latency": round(latency, 6),
        "final_score": final_score,
    }
