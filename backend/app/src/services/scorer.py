import json
from pathlib import Path

import pandas as pd
from sklearn.metrics import f1_score

from app.utils.logger import get_logger

logger = get_logger(__name__)


def score_submission(job_dir: str, valid_csv_path: str) -> dict:
    """Score a submission by comparing runner predictions against ground truth.

    Args:
        job_dir: Path to the job's sandbox directory (contains predictions.csv
                 and a metadata JSON file).
        valid_csv_path: Path to the ground-truth labels CSV
                        (with ``User_ID`` and ``Purchased_Coverage_Bundle`` columns).

    Returns:
        Verdict dict: {size, accuracy, latency, final_score}.
    """
    job_path = Path(job_dir)

    predictions_path = job_path / "predictions.csv"
    meta_path = job_path / "x9f_7KqL2vR8mTz.json"

    if not predictions_path.exists():
        raise FileNotFoundError(f"predictions.csv not found in {job_dir}")
    if not meta_path.exists():
        raise FileNotFoundError(f"metadata file not found in {job_dir}")

    # --- read metadata ---
    with open(meta_path, "r") as f:
        meta = json.load(f)

    size = meta.get("size", 0.0)
    latency = meta.get("latency", 0.0)

    # --- read labels and predictions ---
    labels_df = pd.read_csv(valid_csv_path)
    preds_df = pd.read_csv(predictions_path)

    # Validate that all label User_IDs are present in predictions
    missing_ids = set(labels_df["User_ID"]) - set(preds_df["User_ID"])
    if missing_ids:
        raise ValueError(
            f"Predictions are missing {len(missing_ids)} User_ID(s) "
            f"that are present in labels: {sorted(missing_ids)[:10]}..."
        )

    # Join on User_ID so rows are properly aligned
    merged = labels_df.merge(preds_df, on="User_ID", suffixes=("_true", "_pred"))

    y_true = merged["Purchased_Coverage_Bundle_true"]
    y_pred = merged["Purchased_Coverage_Bundle_pred"]

    # --- Macro F1 score ---
    macro_f1 = f1_score(y_true, y_pred, average="macro")

    # --- final score with size & latency penalties ---
    size_penalty = max(0.5, 1 - size / 200)
    duration_penalty = max(0.5, 1 - latency / 10)
    final_score = round(macro_f1 * size_penalty * duration_penalty, 6)

    return {
        "size": round(size, 4),
        "accuracy": round(macro_f1, 6),
        "latency": round(latency, 6),
        "final_score": final_score,
    }
