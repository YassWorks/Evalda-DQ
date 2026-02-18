"""
Judge runner -- executed inside the ephemeral Runner container.

PYTHONPATH is set so that both /sandbox/code and /sandbox/libs are importable.
The script imports the user's solution module, runs the pipeline
(preprocess -> load_model -> predict), and emits a JSON verdict to STDOUT.

Exit-code semantics (consumed by the worker):
  0  -- success, STDOUT contains JSON verdict
  1  -- user code error (traceback on STDERR)
"""

import json
import sys
import time
import traceback
from pathlib import Path


def _fail(reason: str):
    """Print failure info and exit with code 1."""
    print(f"[JUDGE FAIL] {reason}", file=sys.stderr)
    sys.exit(1)


def get_model_size() -> float:
    """Get model size in MB."""
    try:
        root = Path.cwd()
        model_files = list(root.glob("model.*"))

        if not model_files:
            raise FileNotFoundError(
                "No file matching 'model.*' found in root directory."
            )

        if len(model_files) > 1:
            raise RuntimeError(
                f"Multiple files matching 'model.*'"
            )

        size_bytes = model_files[0].stat().st_size
        return size_bytes / (1024 * 1024)

    except Exception:
        _fail("Failed to get model size.")


def calculate_score(accuracy: float, size: float, duration: float) -> float:
    """Calculate a score based on accuracy, model size, and prediction duration."""
    size_penalty = max(0.5, 1 - size / 100)
    duration_penalty = max(0.5, 1 - duration / 10)
    return round(accuracy * size_penalty * duration_penalty, 6)


def get_model_accuracy(predictions, labels) -> float:
    """Compute accuracy as the fraction of correct predictions."""
    if predictions is None or labels is None:
        return 0.0
    try:
        correct = sum(p == l for p, l in zip(predictions, labels))
        return correct / len(labels) if len(labels) > 0 else 0.0
    except Exception:
        _fail("Failed to compute model accuracy.")


def run():
    test_data_path = "/data/valid.csv"

    try:
        from solution import preprocess, load_model, predict

    except ImportError as exc:
        _fail(f"Cannot import solution module: {exc}")

    # ------------ loading test data ------------

    try:
        import pandas as pd

        df = pd.read_csv(test_data_path)
        X = df.drop(columns=["label"])
        y = df["label"]

    except FileNotFoundError:
        _fail(f"Test data not found at {test_data_path}")
    except Exception as exc:
        _fail(f"Failed to load test data: {exc}")

    # ------------ preprocessing the data ------------

    try:
        df_processed = preprocess(X)

    except Exception as exc:
        _fail(f"preprocess() raised an error: {exc}")

    # ------------ judging the solution ------------

    try:
        model = load_model()

    except Exception as exc:
        _fail(f"load_model() raised an error: {exc}")

    size = get_model_size()

    try:
        start = time.perf_counter()
        predictions = predict(df_processed, model)
        duration = time.perf_counter() - start

    except Exception as exc:
        _fail(f"predict() raised an error: {exc}")

    accuracy = get_model_accuracy(predictions, y)

    verdict = {
        "size": round(size, 4),
        "accuracy": round(accuracy, 6),
        "latency": round(duration, 6),
        "final_score": calculate_score(accuracy, size, duration),
    }

    # ------------ submission accepted ------------
    print(json.dumps(verdict))
    sys.exit(0)
    # ---------------------------------------------


if __name__ == "__main__":
    try:
        run()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        sys.exit(1)
