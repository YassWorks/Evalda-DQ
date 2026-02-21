# DO-Judge: Comprehensive Technical Rules Summary

This document consolidates every technical detail from the DO-Judge codebase that is relevant to hackathon participants.

---

## 1. Problem Statement

**Task:** Multi-class classification — predict which `Purchased_Coverage_Bundle` (integer 0–9) a prospective customer will choose. There are 10 classes.

**Target Variable Mapping:**

| ID | Bundle Name |
|----|-------------------------|
| 0 | Auto_Comprehensive |
| 1 | Auto_Liability_Basic |
| 2 | Basic_Health |
| 3 | Family_Comprehensive |
| 4 | Health_Dental_Vision |
| 5 | Home_Premium |
| 6 | Home_Standard |
| 7 | Premium_Health_Life |
| 8 | Renter_Basic |
| 9 | Renter_Premium |

**Data Files Provided:**
- `train.csv` — Training set with features AND target column `Purchased_Coverage_Bundle`.
- `test.csv` — Test set (features only). The auto-evaluator feeds this to your code.

---

## 2. Submission Format

### 2.1 ZIP Structure

Your `.zip` must contain **exactly 3 files at the root** (no nested folders):

| File | Required | Notes |
|---------------------|----------|---------------------------------------------------------------------|
| `solution.py` | Yes | Must export `preprocess`, `load_model`, `predict` functions. |
| `model.*` | Yes | Exactly one file starting with `model` (e.g., `model.pkl`, `model.pt`). |
| `requirements.txt` | Yes | Extra pip packages. Can be empty but **must** exist. |

### 2.2 solution.py Interface

You must implement exactly three functions with these signatures:

```python
def preprocess(df):
    # Takes a pandas DataFrame, returns a pandas DataFrame.
    # Do NOT drop the 'User_ID' column here.
    return df

def load_model():
    # Load and return your trained model.
    # Example: return joblib.load('model.pkl')
    return model

def predict(df, model):
    # Takes preprocessed DataFrame + model, returns predictions DataFrame.
    # Must return a pandas DataFrame with exactly two columns:
    #   User_ID, Purchased_Coverage_Bundle
    return predictions
```

### 2.3 predict() Output Format

Must return a **pandas DataFrame** with exactly two columns:

```
User_ID,Purchased_Coverage_Bundle
USR_060868,7
USR_060869,2
USR_060870,4
...
```

- Every `User_ID` from the test set **must** be present (missing IDs cause a scoring error).
- `Purchased_Coverage_Bundle` must contain integer predictions (0–9).

### 2.4 Allowed Model File Extensions

`.joblib`, `.onnx`, `.pkl`, `.h5`, `.pb`, `.pt`, `.pth`, `.safetensors`, `.keras`, `.tflite`, `.bin`

### 2.5 Allowed Text File Extensions

`.py`, `.txt`, `.json`, `.md`, `.csv`

---

## 3. Scoring Formula

```
final_score = macro_f1 * size_penalty * duration_penalty
```

### 3.1 Macro F1-Score

- F1 is the harmonic mean of precision and recall.
- **Macro** variant: computes F1 per class independently, then takes the **unweighted** average.
- Every bundle matters equally, regardless of class frequency.
- Computed using `sklearn.metrics.f1_score(y_true, y_pred, average="macro")`.

### 3.2 Size Penalty

```
size_penalty = max(0.5, 1 - model_size_mb / 200)
```

- A 0 MB model = 1.0 (no penalty).
- A 100 MB model = 0.5.
- **Floors at 0.5** — no model, however large, loses more than half its F1.
- Model size is measured from the `model.*` file on disk in MB.

### 3.3 Latency Penalty

```
duration_penalty = max(0.5, 1 - predict_seconds / 10)
```

- 0 seconds = 1.0 (no penalty).
- 5 seconds = 0.5.
- **Floors at 0.5.**
- **Only `predict()` is timed** — `preprocess()` and `load_model()` run before the clock starts.

### 3.4 Final Score Rounding

- `final_score` is rounded to 6 decimal places.
- `accuracy` (macro F1) is rounded to 6 decimal places.
- `size` is rounded to 4 decimal places.
- `latency` is rounded to 6 decimal places.

---

## 4. Resource Constraints & Limits

| Constraint | Value |
|-----------------------------|--------------------|
| Max upload size | 50 MB |
| Max uncompressed ZIP size | 500 MB |
| Max compression ratio | 100:1 (zip bomb protection) |
| Container memory (judging) | 1 GB |
| Container CPU (judging) | 1 core (cpu_quota=100000) |
| Execution timeout (judging) | 120 seconds |
| Container memory (security) | 128 MB |
| Container CPU (security) | 0.5 core (cpu_quota=50000) |
| Security check timeout | 30 seconds |
| Submissions per team | 20 (lifetime, not resettable) |
| tmpfs in runner | 100 MB |
| File upload chunk size | 1 MB |

---

## 5. Security Rules & Validation

### 5.1 ZIP Validation (sandbox/verify.py)

Before any evaluation, the ZIP file goes through security checks:

1. **Magic bytes check**: File must start with `PK\x03\x04` (valid ZIP header).
2. **No empty files**: Zero-byte files are rejected.
3. **Path traversal protection**: No `..` in paths, no absolute paths starting with `/`.
4. **No hidden files**: No files starting with `.` (dot-prefixed names).
5. **Zip bomb protection**: Total uncompressed size must be < 500 MB; compression ratio must be < 100:1 for files > 1 KB.
6. **No symlinks**: Unix symlink detection via external attributes.
7. **Flat structure only**: No nested directories — all files must be at the ZIP root.
8. **Extension allowlist**: Only the text and model extensions listed above.
9. **Text file content validation**: Text files are checked for null bytes (binary content disguised as text is rejected).
10. **No encrypted/password-protected ZIPs**.
11. **Required files**: `solution.py` and `requirements.txt` must exist.
12. **Single model file**: Exactly one file with prefix `model` required.

### 5.2 requirements.txt Sanitization (extractor.py)

During extraction, `requirements.txt` is sanitized to reject dangerous pip options:

**Forbidden options** (will cause rejection):
- `--extra-index-url`, `--index-url`, `--find-links`, `--trusted-host`
- `--no-binary`, `--pre`, `--no-build-isolation`
- `--config-settings`, `--global-option`, `--build-option`, `--install-option`
- Short forms: `-i`, `-f`

Only plain package specifiers with optional version pins and comments are allowed.

### 5.3 Dependency Installation

- Dependencies are installed using `uv pip install` with `--only-binary :all:` (no building from source).
- `--no-upgrade` prevents overriding pre-installed packages.
- `--no-cache` is used.
- Builder has network access (to PyPI) but via an isolated Docker network that blocks access to host/other containers.

### 5.4 Container Security

**Security check container:**
- No network (`network_mode="none"`).
- Read-only filesystem (`read_only=True`).
- Process limit: 64 PIDs.
- tmpfs: 10 MB, noexec, nosuid, nodev.

**Extractor container:**
- No network.
- 128 MB memory.
- Half a CPU core.
- tmpfs: 100 MB, noexec, nosuid, nodev.

**Builder container:**
- Isolated network (PyPI access only).
- 1 GB memory.
- 1 CPU core.
- tmpfs: 200 MB, noexec, nosuid, nodev.

**Runner container (your code executes here):**
- **No network** (`network_mode="none"`).
- 1 GB memory.
- 1 CPU core.
- tmpfs: 100 MB, noexec, nosuid, nodev.
- Features data mounted read-only at `/features/`.
- Sandbox directory mounted read-write.
- No access to labels (scoring is done separately by the trusted scorer).

---

## 6. Pre-installed Packages in Evaluation Container

These are already installed — do NOT list them in `requirements.txt`:

| Package | Version |
|--------------|------------------|
| numpy | 1.26.4 |
| scipy | 1.11.4 |
| pandas | 2.1.4 |
| scikit-learn | 1.3.2 |
| xgboost | 2.0.3 |
| lightgbm | 4.6.0 |
| catboost | 1.2.3 |
| torch | 2.6.0 (CPU) |
| torchvision | 0.21.0 |
| torchaudio | 2.6.0 |
| tensorflow | 2.14.0 |
| joblib | 1.3.2 |

You **can** add extra packages via `requirements.txt`. You **cannot** override pre-installed versions.

---

## 7. Rate Limits

| Endpoint | Rate Limit | Key |
|------------------------------------|------------------|---------------------|
| `POST /submissions` (submit) | 1 per minute | Per authenticated user |
| `GET /submissions` (my subs) | 10 per minute | Per authenticated user |
| `GET /submissions/team` | 10 per minute | Per authenticated user |
| `GET /submissions/remaining` | 20 per minute | Per authenticated user |
| `GET /leaderboard` | 10 per minute | Per IP address |

Rate limiting is enforced via `slowapi`. The user identity is extracted from a verified JWT token (signature checked via Supabase JWKS or HS256 secret) so token spoofing to bypass rate limits is not possible.

---

## 8. Competition Timing & Blind Mode

- **COMPETITION_START** and **COMPETITION_END** are configured via environment variables (ISO format).
- **BLIND_DURATION_HOURS**: Default 1 hour before competition end.
- During the blind window (last N hours), the leaderboard is **frozen** at the pre-blind snapshot stored in Redis.
- Teams can still submit during blind mode, but scores won't update on the public leaderboard.
- Only the submitting team can see their own team name on the leaderboard; all others are anonymous.

---

## 9. Evaluation Pipeline Phases

1. **Upload & Security Check** — ZIP uploaded, streamed to temp storage, validated in isolated sandbox container.
2. **Storage** — If security passes, file uploaded to Supabase storage bucket.
3. **Queue** — Submission ID pushed to Celery evaluation queue.
4. **Phase A: Extractor** — Secure unzip in container with no network. Validates and sanitizes `requirements.txt`.
5. **Phase B: Builder** — Installs user dependencies via `uv` in container with isolated network (PyPI only).
6. **Phase C: Runner** — Executes user code (`solution.py`) in locked-down container with no network. Only features are provided (no labels). Writes `predictions.csv` and metadata JSON.
7. **Phase D: Scorer** — Trusted scoring in the worker process (not in user container). Compares predictions against ground truth labels. Computes macro F1, applies size and latency penalties.

---

## 10. Submission Lifecycle & Statuses

| Status | Meaning |
|------------|----------------------------------------------|
| `pending` | Record created, security checks in progress |
| `processing` | Evaluation pipeline running (stream only) |
| `accepted` | Successfully evaluated and scored |
| `rejected` | Failed at any stage (security, build, run) |

---

## 11. Key Tips from the Documentation

- **Don't just chase F1.** A lightweight, fast model with slightly lower F1 can outscore a bloated one.
- `preprocess()` and `load_model()` are NOT timed — only `predict()` is.
- Model size is measured from the file on disk, not in-memory size.
- Submissions are per-team (20 total), not per-user.
- The runner has **no internet access** — all model weights and data must be in the ZIP.
- Labels are never exposed to user code — scoring happens in a trusted process.
- Celery job concurrency is 5 (configurable) — jobs may queue during peak times.
- Redis verdict streams expire after 1 hour.
- Only `.zip` file extension is accepted for upload.
