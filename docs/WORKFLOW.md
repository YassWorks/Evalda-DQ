# Workflow

This document traces the complete lifecycle of a submission — from the moment a participant clicks "Submit" to the moment their score appears on the leaderboard. It is the step-by-step companion to [ARCHITECTURE.md](./ARCHITECTURE.md), which explains _why_ the system is designed the way it is. This document explains _what happens, in what order, and where._

Every step references the actual source file responsible. If you are debugging, extending, or auditing the system, this is your map.

---

## Table of Contents

- [What Participants Submit](#what-participants-submit)
- [The Scoring Formula](#the-scoring-formula)
- [Frontend to Backend Handoff](#frontend-to-backend-handoff)
- [Pre-Validation (FastAPI)](#pre-validation-fastapi)
- [Phase 0 — Security Sandbox](#phase-0--security-sandbox)
- [Queue Dispatch](#queue-dispatch)
- [Phase A — Extraction and Sanitization](#phase-a--extraction-and-sanitization)
- [Phase B — Dependency Installation](#phase-b--dependency-installation)
- [Phase C — Model Execution](#phase-c--model-execution)
- [Phase D — Scoring (Trusted)](#phase-d--scoring-trusted)
- [Result Persistence and Cleanup](#result-persistence-and-cleanup)
- [Leaderboard Update](#leaderboard-update)
- [What the Participant Sees](#what-the-participant-sees)
- [End-to-End Sequence](#end-to-end-sequence)

---

## What Participants Submit

A submission is a `.zip` file (max 50MB) containing exactly three things at the zip root (no nested directories):

| File               | Purpose                                                                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `solution.py`      | Must export three functions: `preprocess(df)`, `load_model()`, `predict(df, model)`                                                                      |
| `requirements.txt` | Python dependencies (plain specifiers only, no pip options)                                                                                              |
| `model.*`          | Exactly one model file with an approved extension (`.joblib`, `.onnx`, `.pkl`, `.h5`, `.pb`, `.pt`, `.pth`, `.safetensors`, `.keras`, `.tflite`, `.bin`) |

Additional files with approved extensions (`.py`, `.txt`, `.json`, `.md`, `.csv`) are allowed but not required. The template contract:

```python
def preprocess(df):        # receives raw features DataFrame, returns processed DataFrame
def load_model():           # returns the loaded model object
def predict(df, model):     # returns a DataFrame with User_ID and Purchased_Coverage_Bundle
```

The system calls these three functions sequentially. `predict()` is the only one that is timed.

Each team is allowed **20 accepted submissions**. Rejected submissions (format errors, build failures, runtime errors) do not count toward this cap.

---

## The Scoring Formula

```
final_score = macro_f1 × size_penalty × latency_penalty
```

Where:

```
size_penalty    = max(0.5, 1 − model_size_mb / 200)
latency_penalty = max(0.5, 1 − predict_duration_seconds / 10)
```

**Macro F1** is computed using sklearn's `f1_score(y_true, y_pred, average="macro")` against ground-truth labels that are never exposed to participants.

**Why penalties are capped at 0.5:** A 400MB model or a 20-second prediction time receives the maximum penalty — but that penalty only halves the raw F1 score. A large, accurate model is still rewarded for its accuracy. The penalty discourages bloat and slowness without zeroing out genuinely good models.

**Why Macro F1:** The classification task (predicting insurance coverage bundles) has multiple classes. Macro F1 weights each class equally regardless of support, preventing models from gaming the score by only predicting the majority class.

→ _Source: `backend/app/src/services/scorer.py`_

---

## Frontend to Backend Handoff

Two upload paths exist. Both end at the same backend endpoint.

### Path A — Direct upload (primary)

```
Browser  ──POST /submissions──▶  FastAPI backend
              (FormData + Bearer JWT)
```

The browser gets the Supabase `accessToken` from the active session, wraps the `.zip` in a `FormData`, and POSTs directly to the backend's `/submissions` endpoint.

→ _Source: `frontend/lib/api/submit-upload.ts`_

### Path B — Server action proxy (fallback)

```
Browser  ──▶  Next.js server action  ──POST /submissions──▶  FastAPI backend
                  (reads JWT from cookies,
                   forwards FormData)
```

The Next.js server action creates a Supabase server client, extracts the session token from cookies, and forwards the request to the backend.

→ _Source: `frontend/lib/actions/submit.ts`_

### Why two paths?

Path B was the original design. But Vercel serverless functions have a **4.5MB body-size limit** (`FUNCTION_PAYLOAD_TOO_LARGE`). ML model files routinely exceed this. Path A bypasses the Next.js server entirely for uploads, sending the file directly from the browser to the backend. Path B remains as a fallback for environments without the `NEXT_PUBLIC_BACKEND_URL` configured.

In both paths, the Supabase JWT is forwarded as a `Bearer` token. The backend independently verifies this token — it never trusts the frontend's claim of who the user is.

---

## Pre-Validation (FastAPI)

The entry point is `POST /submissions`, rate-limited to **1 request per minute per user**.

`SubmissionsService.handle_submission()` runs these steps synchronously before any container is involved:

```
1. Team membership check
2. Quota check
3. File extension check
4. Database record creation  ←  status = "pending"
5. Security sandbox          ←  Phase 0
6. Upload to Supabase Storage
7. Push to Celery queue
```

→ _Source: `backend/app/src/services/submissions_service.py`_

### Step 1 — Team membership

Queries `profiles.team_id` for the authenticated user. If `None`, the user is not part of any team and the submission is rejected with HTTP 400. Teams are pre-assigned via the whitelist — there is no self-service team creation.

### Step 2 — Quota check

Queries `teams.submissions_count` and compares against `MAX_SUBMISSIONS_PER_TEAM` (default: 20). If the team has no submissions remaining, the request is rejected.

### Step 3 — File extension

Only `.zip` is accepted. Any other extension is rejected immediately.

### Step 4 — Record creation

A row is inserted into the `submissions` table with `status="pending"` to obtain a `submission_id`. This happens **before** any file processing. The reason: if any subsequent step fails, the system has a record to mark as `"rejected"`. Without this, failed submissions would silently disappear.

If any step after this point fails, the catch block calls `_mark_as_rejected(sub_id)` to update the record's status.

### Why the security sandbox runs before queueing

The security sandbox (Phase 0) runs in the FastAPI process, not in the Celery worker. This is a deliberate "fail fast" decision — a malformed or malicious zip is caught immediately and the user gets a synchronous error response. Without this, a bad submission would occupy a worker slot for seconds before being rejected, wasting limited judging capacity at peak load.

---

## Phase 0 — Security Sandbox

The security sandbox validates the zip file structure before anything else touches it.

→ _Source: `backend/app/src/services/security_service.py`, `backend/app/src/services/builder_service.py`, `backend/sandbox/verify.py`_

### File staging

`SecurityService.handle_upload_stream()` reads the uploaded file in **1MB chunks** to a temporary path on the `submissions_vol` tmpfs at `/mnt/submissions/{sub_id}/submission.zip`. The total size is enforced during streaming — if the file exceeds 50MB, the upload is aborted before the file is fully written. If the tmpfs is full (`ENOSPC`), the user receives a 503.

### Container execution

`BuilderService.run_security_container()` spawns the `dqjudge-verify` container. The submission directory is mounted **read-only** at `/input`. The container receives a single argument: the path to the zip file.

`verify.py` runs the following checks in order. Each check that fails exits immediately with code 1 and writes a `[SECURITY FAIL]` message to stderr.

**1. Magic bytes** — The first 4 bytes must be `PK\x03\x04` (the ZIP file signature). Catches renamed non-zip files.

**2. Path traversal** — Every entry in the zip is checked for `..` segments, absolute paths (`/`), and dotfiles (names starting with `.`). Catches directory traversal attacks that could write outside the extraction directory.

**3. Zip bombs** — Two checks: total uncompressed size must be ≤ 500MB, and any individual file larger than 1KB must have a compression ratio ≤ 100:1. Catches both classic zip bombs (one huge file) and recursive bombs (many small highly-compressed files).

**4. Symlinks** — Unix `external_attr` bits are checked for the symlink flag (`0xA000`). Symlinks inside a zip could point to arbitrary paths on the host filesystem after extraction.

**5. Nested directories** — All files must be at the zip root. Any path containing `/` is rejected. This simplifies the execution model — the runner expects `solution.py`, `requirements.txt`, and `model.*` in a flat directory.

**6. Extension allowlist** — Only approved text and model extensions are permitted. Unknown extensions are rejected.

**7. Binary masquerading** — Text files (`.py`, `.txt`, `.json`, etc.) have their first 1KB read. If null bytes are found, the file is likely a renamed binary and the submission is rejected.

**8. Required files** — The zip must contain `solution.py`, `requirements.txt`, and exactly one file starting with `model` with an approved model extension.

### Error extraction

If the container exits with a non-zero code, `DockerService.parse_logs_for_error()` scans the container's stderr for lines containing `[SECURITY FAIL]` and extracts the human-readable reason. This reason is returned to the user in the HTTP response.

### Cleanup

The container is removed and the temporary submission directory is deleted in a `finally` block, regardless of success or failure. The zip file never persists on the tmpfs longer than the duration of this check.

---

## Queue Dispatch

After Phase 0 passes:

### Upload to storage

`_store_file()` reads the upload again in 1MB chunks (re-reading from the `UploadFile` after seeking to 0), enforces the size limit again, and uploads to Supabase Storage at path `submissions/{team_id}/{sub_id}.zip`. The `s3_key` is written back to the submission's database record.

### Push to Celery

`process_submission.delay(job_id)` enqueues the submission ID as a Celery task on the `process_submission` queue. The task is serialized as JSON. From this point, the HTTP response returns `{"submission_id": sub_id}` to the client and the rest of the pipeline runs asynchronously.

→ _Source: `backend/app/src/services/worker/tasks.py`_

---

## Phase A — Extraction and Sanitization

The Celery task begins. The worker creates a job directory at `/mnt/judging/{job_id}/` on the `judging_vol` tmpfs, downloads the zip from Supabase Storage, and publishes its first stream update (5% progress).

→ _Source: `backend/app/src/services/judge_service.py`, `backend/app/src/services/scripts/extractor.py`_

### Container execution

`JudgeService.run_extractor()` fills the `extractor.py` template with paths and runs it as `python -c <script>` in a `python:3.10-slim-bookworm` container. Only this job's subdirectory is mounted at `/sandbox` — other concurrent jobs' directories are invisible.

The extractor:

1. Creates `/sandbox/code/`
2. Extracts the zip into it
3. Checks that `requirements.txt` exists
4. **Sanitizes `requirements.txt`**

### Requirements sanitization

Every line is matched against a regex that catches dangerous pip options:

```
--extra-index-url    Redirect to a malicious PyPI mirror
--index-url          Replace the default package index entirely
--find-links         Point to a malicious local or remote path
--trusted-host       Disable SSL certificate verification for a host
--no-binary          Force source distribution builds (see Phase B)
--pre                Pull unstable or malicious pre-release versions
--no-build-isolation Escape pip's build sandbox
--config-settings    Inject arbitrary build system configuration
--global-option      Pass flags to setup.py
--build-option       Pass flags to setup.py build
--install-option     Pass flags to setup.py install
```

Short forms (`-i`, `-f`) are also caught. Any match rejects the entire submission.

The sanitized content is printed to stdout and captured by the worker for logging. Comments and blank lines are stripped.

### On failure

If the container exits non-zero, `DockerService.parse_logs_for_error()` extracts the `[JUDGE FAIL]` reason. The task raises `JudgeContainerError("Extractor", reason)`, which is caught by the top-level handler and mapped to a user-facing message:

> _"Submission rejected during extraction. Check your zip file and requirements.txt. This is often caused by invalid requirements.txt syntax."_

---

## Phase B — Dependency Installation

Stream update: 30% progress — _"Installing your dependencies..."_

→ _Source: `backend/app/src/services/judge_service.py`, `backend/app/src/services/scripts/builder.sh`_

### Container execution

`JudgeService.run_builder()` fills the `builder.sh` template and runs it as `bash -c <script>` in the `dqjudge-judge` image. The builder network (`dqjudge-builder-net`) provides outbound internet for PyPI while blocking container-to-container communication.

The install command:

```bash
uv pip install -r /sandbox/code/requirements.txt \
    --target /sandbox/libs \
    --system \
    --no-cache \
    --no-upgrade \
    --only-binary :all:
```

Key flags:

| Flag                     | Purpose                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `--target /sandbox/libs` | Installs into a separate directory, not the system Python   |
| `--system`               | Uses the system Python interpreter (no virtualenv overhead) |
| `--no-cache`             | No pip cache — ephemeral container, nothing to reuse        |
| `--no-upgrade`           | Don't upgrade already-installed base packages               |
| `--only-binary :all:`    | **Refuses source distributions entirely**                   |

**`--only-binary :all:` is critical.** Source distributions execute `setup.py` during installation. A malicious `setup.py` with network access (the builder has outbound internet) could exfiltrate data, install backdoors, or attack internal services. By refusing all source builds, this entire attack surface is eliminated.

**Why `uv` over `pip`:** `uv` is 10–100x faster than pip for dependency resolution and installation. At peak load (400 submissions/hour), this speed difference directly translates to throughput. The `dqjudge-judge` image copies `uv` from `ghcr.io/astral-sh/uv:latest` at build time.

### On failure

Builder failures are usually caused by:

- Dependencies with no binary wheel available for the platform
- Dependency trees exceeding the 1GB memory limit
- Network timeouts during package download

The user-facing message:

> _"Submission rejected during building (installing your requirements). Check your requirements.txt. This often occurs if your dependencies are too large or have large binary wheels that exceed resource limits."_

---

## Phase C — Model Execution

Stream update: 55% progress — _"Running evaluation..."_

→ _Source: `backend/app/src/services/judge_service.py`, `backend/judge/runner.py`_

### Container execution

`JudgeService.run_runner()` runs `python /app/runner.py` in the `dqjudge-judge` image with **no network access**. Two volumes are mounted:

- Job directory at `/sandbox` (read-write) — for writing predictions and metadata
- Features data at `/features` (read-only) — the feature CSV used for evaluation

**Labels are not mounted.** The ground-truth CSV exists only in the worker service's filesystem. This is the trust boundary described in [ARCHITECTURE.md](./ARCHITECTURE.md#the-trust-boundary).

The environment sets `PYTHONPATH=/sandbox/libs:/sandbox/code:$PYTHONPATH` so user dependencies (from Phase B) and user code are importable.

### Execution sequence

`runner.py` executes the following steps:

```
1. from solution import preprocess, load_model, predict
2. df = pd.read_csv("/features/features.csv")
3. df_processed = preprocess(df)
4. model = load_model()
5. size = measure model file size via glob("model.*")
6. start = time.perf_counter()
7. predictions = predict(df_processed, model)
8. duration = time.perf_counter() - start
9. Write predictions.csv
10. Write metadata JSON
```

### Measurements

**Model size** — determined by globbing `model.*` in the working directory and reading `stat().st_size`. Converted to MB.

**Latency** — `time.perf_counter()` wraps only the `predict()` call. This is a monotonic clock with nanosecond resolution, unaffected by system clock adjustments.

### Output files

Two files are written to `/sandbox/`:

| File                   | Contents                                                         |
| ---------------------- | ---------------------------------------------------------------- |
| `predictions.csv`      | DataFrame with `User_ID` and `Purchased_Coverage_Bundle` columns |
| `x9f_7KqL2vR8mTz.json` | `{"size": <MB>, "latency": <seconds>}`                           |

The metadata filename is deliberately obfuscated. Function names in the runner (`run4r_8723`, `get_model_size_8e23tAf`) are also obfuscated. This discourages participants from reverse-engineering the measurement mechanism by inspecting container behavior or output files.

### On failure

Runner failures are usually caused by:

- Import errors in `solution.py`
- Exceptions in `preprocess()`, `load_model()`, or `predict()`
- Infinite loops hitting the container timeout
- Memory exhaustion from oversized models

The user-facing message:

> _"Submission rejected during execution (the container failed to run your code). Check your code for errors or infinite loops."_

---

## Phase D — Scoring (Trusted)

This is the only phase that does **not** run in a container. It runs directly in the Celery worker process — fully trusted, completely isolated from user code.

→ _Source: `backend/app/src/services/scorer.py`_

### Why not in a container

The scorer needs access to ground-truth labels. If it ran inside a container, the labels would need to be mounted into that container. User code (or artifacts left behind by user code) could potentially access them. The trust boundary is absolute: labels exist only on the trusted side.

See [The Trust Boundary](./ARCHITECTURE.md#the-trust-boundary) in ARCHITECTURE.md for the full story of why this decision was made.

### Scoring steps

```
1. Read /mnt/judging/{job_id}/predictions.csv
2. Read /mnt/judging/{job_id}/x9f_7KqL2vR8mTz.json  →  {size, latency}
3. Read /mnt/labels_data/labels.csv                  →  ground truth
4. Validate: all label User_IDs present in predictions
5. Merge predictions and labels on User_ID
6. Compute Macro F1 via sklearn
7. Apply penalties:
     size_penalty    = max(0.5, 1 − size / 200)
     latency_penalty = max(0.5, 1 − latency / 10)
     final_score     = macro_f1 × size_penalty × latency_penalty
8. Return {size, accuracy, latency, final_score}
```

If `predictions.csv` or the metadata file is missing, the scorer raises `FileNotFoundError` and the submission is rejected. If predictions are missing `User_ID`s that exist in the labels, a `ValueError` is raised with the first 10 missing IDs for debugging.

---

## Result Persistence and Cleanup

→ _Source: `backend/app/src/services/worker/tasks.py`_

### On success

```
1. Update submissions row:
     status     = "accepted"
     size       = verdict.size
     accuracy   = verdict.accuracy
     latency    = verdict.latency
     final_score = verdict.final_score

2. Fetch team_id from the submission record

3. Call RPC: increment_submission_count(team_id)
     → atomically bumps teams.submissions_count

4. Call RPC: update_best_score(p_team_id)
     → recomputes teams.best_score as MAX(final_score)
       from all accepted submissions for this team

5. Publish terminal stream update:
     status    = "accepted"
     progress  = "100"
     verdict   = "ACCEPTED"
     + all metric values as strings

6. Return {job_id, status, verdict}
```

Both RPCs are locked to `service_role` only. Even if a user discovers the function names, they cannot call them from the client.

### On failure

At any phase, if a `JudgeContainerError` is raised:

```
1. Update submissions row: status = "rejected"
2. Publish terminal stream update:
     status   = "rejected"
     progress = "0"
     message  = phase-specific human-readable error
3. Re-raise the exception (Celery marks the task as failed)
```

For unexpected exceptions (not `JudgeContainerError`), a generic rejection message is published.

### Cleanup (always)

In the `finally` block, regardless of success or failure:

```
1. Delete job directory: shutil.rmtree(/mnt/judging/{job_id}/)
2. Set Redis stream TTL: EXPIRE verdict_stream:{job_id} 3600
```

The job directory is ephemeral — predictions, metadata, extracted code, and installed dependencies are all deleted immediately. The Redis stream persists for 1 hour so clients that reconnect can still retrieve the verdict.

### Background janitor

Every 10 minutes, a background task runs two cleanup operations:

1. **Container pruning** — removes stopped Docker containers older than 5 minutes
2. **Storage cleanup** — calls the `get_expired_submissions` RPC to find Supabase Storage objects older than 1 hour and deletes them

This prevents resource accumulation during long-running competitions.

→ _Source: `backend/app/utils/janitor.py`_

---

## Leaderboard Update

The `update_best_score` RPC (called in the persistence step above) recomputes the team's `best_score` as `MAX(final_score)` from all accepted submissions. This is the value displayed on the leaderboard.

### How the leaderboard is served

`GET /leaderboard` (rate-limited to 10/minute by IP) queries the `teams` table ordered by `best_score` descending and returns a ranked list.

**Anonymity:** Each entry contains `rank`, `best_score`, and `team_name`. But `team_name` is only populated for the requesting user's own team. All other entries have `team_name: null`. If the request has no JWT (public visitor), every entry is anonymous.

**Blind period:** During the final hour (configurable) of the competition, the leaderboard freezes. The first request during the blind window snapshots current rankings into a Redis key. All subsequent requests serve the cached snapshot. Scores are still recorded internally — teams can still submit and see their own verdict. They just can't see how others are doing.

→ _Source: `backend/app/src/services/leaderboard_service.py`_

---

## What the Participant Sees

After submitting, the frontend opens a WebSocket connection to `/verdict/stream/{submission_id}`. The participant sees real-time progress:

```
[▓▓░░░░░░░░░░░░░░░░░░]   5%  Downloading submission...
[▓▓▓░░░░░░░░░░░░░░░░░]  15%  Validating submission...
[▓▓▓▓▓▓░░░░░░░░░░░░░░]  30%  Installing your dependencies...
[▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░]  55%  Running evaluation...
[▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓] 100%  Evaluation complete.
```

On completion, they see the verdict: accepted (with score, F1, latency, size) or rejected (with a reason).

If the WebSocket disconnects and reconnects, the `last_id` query parameter lets the stream resume from the last received message — no progress is lost.

Heartbeat messages are sent every 5 seconds during idle periods to keep the connection alive. If no data arrives for ~10 minutes, the connection is closed with a timeout.

→ _Source: `backend/app/src/services/stream_service.py`, `backend/app/src/routers/verdict.py`_

---

## End-to-End Sequence

```
  Browser          Next.js         FastAPI         Redis          Celery          Docker         Supabase
    │                 │                │              │              │               │               │
    │─── upload ─────▶│                │              │              │               │               │
    │    (or direct)──────────────────▶│              │              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │──── auth ───────────────────────────────────────────────────▶│
    │                 │                │◀─── user ──────────────────────────────────────────────────│
    │                 │                │              │              │               │               │
    │                 │                │── team? ─────────────────────────────────────────────────────▶│
    │                 │                │── quota? ────────────────────────────────────────────────────▶│
    │                 │                │── insert(pending) ──────────────────────────────────────────▶│
    │                 │                │              │              │               │               │
    │                 │                │── stage zip to tmpfs ──────────────────────▶│               │
    │                 │                │── run verify container ────────────────────▶│               │
    │                 │                │◀─── exit code + logs ──────────────────────│               │
    │                 │                │── cleanup tmpfs ───────────────────────────▶│               │
    │                 │                │              │              │               │               │
    │                 │                │── upload zip ───────────────────────────────────────────────▶│
    │                 │                │── update s3_key ────────────────────────────────────────────▶│
    │                 │                │              │              │               │               │
    │                 │                │── DELAY ────▶│              │               │               │
    │◀── {sub_id} ────│                │              │              │               │               │
    │                 │                │              │              │               │               │
    │── ws connect ──────────────────▶│              │              │               │               │
    │                 │                │── auth ──────────────────────────────────────────────────────▶│
    │                 │                │── rate check▶│              │               │               │
    │                 │                │── slot ─────▶│              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │              │◀── pick task─│               │               │
    │                 │                │              │              │── download zip ────────────────▶│
    │                 │                │              │◀─ xadd 5% ──│               │               │
    │◀── {5%} ───────────────────────│◀─ xread ────│              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │              │              │── extractor ──▶│               │
    │                 │                │              │◀─ xadd 15% ─│◀── exit 0 ───│               │
    │◀── {15%} ──────────────────────│◀─ xread ────│              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │              │              │── builder ───▶│── PyPI ──▶    │
    │                 │                │              │◀─ xadd 30% ─│◀── exit 0 ───│               │
    │◀── {30%} ──────────────────────│◀─ xread ────│              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │              │              │── runner ────▶│               │
    │                 │                │              │◀─ xadd 55% ─│◀── exit 0 ───│               │
    │◀── {55%} ──────────────────────│◀─ xread ────│              │               │               │
    │                 │                │              │              │               │               │
    │                 │                │              │              │── score (in-process, trusted) │
    │                 │                │              │              │── update DB ──────────────────▶│
    │                 │                │              │              │── inc count RPC ──────────────▶│
    │                 │                │              │              │── best score RPC ─────────────▶│
    │                 │                │              │◀ xadd 100% ─│               │               │
    │◀── {100%, verdict} ────────────│◀─ xread ────│              │               │               │
    │                 │                │              │              │── cleanup dir │               │
    │◀── ws close ───────────────────│── release ──▶│              │               │               │
    │                 │                │              │              │               │               │
```
