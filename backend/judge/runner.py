"""Untrusted runner -- executed inside the sandboxed Runner container.

Runs the user's solution pipeline (preprocess → load_model → predict)
against a features-only CSV (no ground-truth labels).

Outputs:
  /sandbox/predictions.json  -- list of predicted values
  /sandbox/meta.json         -- {"size": float, "latency": float}

Stdout/stderr are NOT used for scoring -- verdict is computed by a
separate trusted scorer that never runs user code.

Exit-code semantics:
  0  -- success, output files written
  1  -- user code error (reason on STDERR)
"""

import json
import sys
import time
import traceback
from pathlib import Path

FEATURES_PATH = "/sandbox/features.csv"
PREDICTIONS_PATH = "/sandbox/predictions.json"
META_PATH = "/sandbox/meta.json"


def _fail(reason: str):
    print(f"[JUDGE FAIL] {reason}", file=sys.stderr)
    sys.exit(1)


def get_model_size() -> float:
    """Get model size in MB."""
    try:
        root = Path.cwd()
        model_files = list(root.glob("model.*"))
        if not model_files:
            raise FileNotFoundError("No file matching 'model.*' found.")
        if len(model_files) > 1:
            raise RuntimeError("Multiple files matching 'model.*'.")
        return model_files[0].stat().st_size / (1024 * 1024)
    except Exception:
        _fail("Failed to get model size.")


def run():
    # --- import user code ---
    try:
        from solution import preprocess, load_model, predict
    except ImportError as exc:
        _fail(f"Cannot import solution module: {exc}")

    # --- load features (NO labels) ---
    try:
        import pandas as pd
        df = pd.read_csv(FEATURES_PATH)
    except FileNotFoundError:
        _fail(f"Features file not found at {FEATURES_PATH}")
    except Exception as exc:
        _fail(f"Failed to load features: {exc}")

    # --- preprocess ---
    try:
        df_processed = preprocess(df)
    except Exception as exc:
        _fail(f"preprocess() raised an error: {exc}")

    # --- load model ---
    try:
        model = load_model()
    except Exception as exc:
        _fail(f"load_model() raised an error: {exc}")

    size = get_model_size()

    # --- predict ---
    try:
        start = time.perf_counter()
        predictions = predict(df_processed, model)
        duration = time.perf_counter() - start
    except Exception as exc:
        _fail(f"predict() raised an error: {exc}")

    # --- write outputs to files (NOT stdout) ---
    try:
        pred_list = list(predictions) if predictions is not None else []
        with open(PREDICTIONS_PATH, "w") as f:
            json.dump(pred_list, f)
        with open(META_PATH, "w") as f:
            json.dump({"size": round(size, 4), "latency": round(duration, 6)}, f)
    except Exception as exc:
        _fail(f"Failed to write output files: {exc}")

    sys.exit(0)


if __name__ == "__main__":
    try:
        run()
    except SystemExit:
        raise
    except Exception:
        traceback.print_exc()
        sys.exit(1)
