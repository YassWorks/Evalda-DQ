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
import os
import traceback


def _fail(reason: str):
    """Print failure info and exit with code 1."""
    print(f"[JUDGE FAIL] {reason}", file=sys.stderr)
    sys.exit(1)


def get_model_size(model) -> float:
    """Estimate model size in MB. Supports common ML frameworks."""
    import pickle

    try:
        return len(pickle.dumps(model)) / (1024 * 1024)
    except Exception:
        return 0.0


def get_model_accuracy(predictions, labels) -> float:
    """Compute accuracy as the fraction of correct predictions."""
    if predictions is None or labels is None:
        return 0.0
    try:
        correct = sum(p == l for p, l in zip(predictions, labels))
        return correct / len(labels) if len(labels) > 0 else 0.0
    except Exception:
        return 0.0


def run():
    # Locate expected test data (placed alongside submission code).
    test_data_path = os.environ.get("TEST_DATA_PATH", "/sandbox/code/test_data.csv")

    try:
        from solution import preprocess, load_model, predict
    except ImportError as exc:
        _fail(f"Cannot import solution module: {exc}")

    try:
        import pandas as pd

        df = pd.read_csv(test_data_path)
    except FileNotFoundError:
        _fail(f"Test data not found at {test_data_path}")
    except Exception as exc:
        _fail(f"Failed to load test data: {exc}")

    try:
        df_processed = preprocess(df)
    except Exception as exc:
        _fail(f"preprocess() raised an error: {exc}")

    try:
        model = load_model()
    except Exception as exc:
        _fail(f"load_model() raised an error: {exc}")

    size = get_model_size(model)

    try:
        start = time.perf_counter()
        predictions = predict(df_processed, model)
        duration = time.perf_counter() - start
    except Exception as exc:
        _fail(f"predict() raised an error: {exc}")

    # If a labels column exists, compute accuracy.
    labels = df.get("label", df.get("target", None))
    accuracy = get_model_accuracy(predictions, labels)

    verdict = {
        "size": round(size, 4),
        "accuracy": round(accuracy, 6),
        "duration": round(duration, 6),
    }

    # The worker captures STDOUT to parse this JSON.
    print(json.dumps(verdict))
    sys.exit(0)


if __name__ == "__main__":
    try:
        run()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        sys.exit(1)
