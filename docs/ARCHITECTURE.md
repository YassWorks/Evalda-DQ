# Architecture

This document explains how Evalda works, why it works the way it does, and what tradeoffs were made to get there. It is written for anyone planning to run, fork, or build upon this system — whether you are a future organizing committee, a backend engineer studying sandboxed code execution, or just curious about how to judge 1,452 ML submissions in 7 hours without going down.

Before diving into implementation details, every section explains the _reasoning_ behind each decision. The constraints shaped the architecture more than any best-practice guide ever could.

---

## Table of Contents

- [Design Philosophy](#design-philosophy)
- [System Overview](#system-overview)
- [Why These Technologies](#why-these-technologies)
- [The Trust Boundary](#the-trust-boundary)
- [The Four-Phase Container Pipeline](#the-four-phase-container-pipeline)
- [Security Model](#security-model)
- [Real-Time Verdict Streaming](#real-time-verdict-streaming)
- [Leaderboard with Blind Mode](#leaderboard-with-blind-mode)
- [Startup and Orchestration](#startup-and-orchestration)
- [Known Limitations and Lessons Learned](#known-limitations-and-lessons-learned)

---

## Design Philosophy

Evalda was built in **two weeks** by a team of **three** for [DataQuest 2026](https://github.com/ieee-insat-sb-cs) — the annual data science competition closing out the DataOverflow event, a collaboration between the IEEE INSAT SB CS Chapter and ACM INSAT. The competition ran for 7 continuous hours with 164 participants across 41 teams. The system processed 1,452 submissions (435 accepted, 1,017 rejected) with a peak throughput of 400 submissions in a single hour.

Three hard constraints defined every architectural decision:

1. **Security.** Participants upload and execute arbitrary Python code. The system must run it without trusting it — not the code, not the dependencies, not the file format.
2. **Reliability.** A data science competition has no "retry next week." Seven hours, one shot. Downtime means participants lose submission windows they cannot get back.
3. **Real-time feedback.** Participants need to iterate. A submission that disappears into a queue with no progress indicator is a competition-killing experience.

The budget was a single Azure VM for the backend, Vercel for the frontend, and Supabase for auth, database, and object storage. No Kubernetes. No managed container orchestration. Every design choice was a direct response to these constraints.

During the competition, the system absorbed three DDoS attacks and multiple targeted exploit attempts. Total downtime was under one minute across two brief maintenance windows — one to increase memory allocation for the dependency installation step, one to improve error messages that were causing confusing rejections. Both were identified and resolved during live operation.

---

## System Overview

The system is composed of four layers:

```
┌─────────────────────────────────────────────────────────────────┐
│                        NGINX (Reverse Proxy)                    │
│                   SSL termination, request filtering             │
└──────────────────────────────┬──────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────┐
│                     FastAPI  (4 uvicorn workers)                 │
│          Auth · Rate Limiting · Submission Intake · WebSocket   │
│                   Leaderboard · Admin Dashboard                 │
└──────────┬──────────────────────────────────┬───────────────────┘
           │                                  │
     ┌─────▼─────┐                    ┌───────▼────────┐
     │   Redis    │◄──────────────────►│  Celery Worker │
     │  Streams   │   broker, cache,   │  (concurrency=2)│
     │  Counters  │   rate limits      │                │
     └─────┬─────┘                    └───────┬────────┘
           │                                  │ Docker SDK
           │                    ┌──────────────▼──────────────┐
           │                    │   Ephemeral Containers       │
           │                    │  ┌────────┐ ┌────────┐      │
           │                    │  │Verify  │ │Extract │      │
           │                    │  └────────┘ └────────┘      │
           │                    │  ┌────────┐ ┌────────┐      │
           │                    │  │ Build  │ │  Run   │      │
           │                    │  └────────┘ └────────┘      │
           │                    └─────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────────────────┐
│                          Supabase                               │
│              Postgres · Auth · Object Storage (S3)              │
└─────────────────────────────────────────────────────────────────┘
```

**Layer 1 — Nginx** reverse-proxies all traffic to FastAPI. In production it handles SSL termination with Let's Encrypt certificates on ports 80 and 443.

**Layer 2 — FastAPI** runs 4 uvicorn workers. The routers are intentionally thin — they handle authentication, rate limiting, and delegation to a service layer that contains all business logic. No router function contains business logic directly.

**Layer 3 — Celery Worker** is a separate process (concurrency of 2) responsible for the actual judging pipeline. It orchestrates ephemeral Docker containers for each submission phase. It communicates with FastAPI only through Redis (streams for progress, broker for task dispatch) and Supabase (database for submission records, storage for zip files).

**Layer 4 — Ephemeral Docker Containers** are spawned per-submission by the worker. Four container types exist — verify, extract, build, and run — each with different network policies and resource limits. They are created, executed, and destroyed for every single submission.

**Data Stores:**

- **Supabase Postgres** — user profiles, team records, submission metadata, RLS-enforced access control
- **Supabase Auth** — JWT-based authentication, whitelist-gated registration
- **Supabase Storage** — submission zip files (private bucket, 50MB limit, zip-only)
- **Redis** — Celery task broker and result backend, verdict progress streams, per-user rate limit counters, WebSocket concurrency tracking, leaderboard blind-mode cache

**Deployment topology:** Azure VM (backend, worker, Redis, Nginx), Vercel (Next.js frontend), Supabase Cloud (managed Postgres, Auth, Storage).

---

## Why These Technologies

Every technology in the stack earned its place by solving a specific problem under the constraints of a two-week build window and a single-VM deployment.

### Supabase over self-managed Postgres + S3

With two weeks to ship, standing up and securing a Postgres instance, implementing JWT auth from scratch, and configuring an S3-compatible object store was not realistic. Supabase provided all three as a managed service with Row-Level Security, storage policies, server-side JWT validation, and database RPCs — features that would have each taken days to build and harden.

The tradeoff: Supabase's client libraries and RPC conventions shaped parts of the codebase. The system is not trivially portable to raw Postgres. For a competition with a fixed timeline, this was acceptable.

### FastAPI + Celery over async-only

The judging pipeline is not I/O-bound in the traditional sense — it orchestrates Docker containers via the Docker SDK, which involves synchronous blocking calls. Running this in async FastAPI handlers would block the event loop and starve all other requests (WebSocket connections, submission uploads, leaderboard queries).

Celery isolates the heavy, blocking judging work into a separate process with its own concurrency model. FastAPI stays responsive. The two communicate through Redis (task broker) and Supabase (shared database). This separation also means a worker crash does not take down the API.

`task_acks_late=True` ensures tasks are acknowledged only after completion — if the worker crashes mid-execution, the task returns to the queue. `worker_prefetch_multiplier=1` prevents the worker from grabbing multiple tasks ahead of time, avoiding resource starvation when two containers are already running.

### Docker containers over VMs

A single Azure VM cannot spin up VMs per submission. Containers give process-level isolation at a fraction of the resource cost. The Docker socket is mounted into the backend and worker services so they can spawn sibling containers (not nested Docker-in-Docker), avoiding the complexity and security concerns of DinD.

The tradeoff: container isolation is weaker than VM isolation. This is mitigated by aggressive hardening — `cap_drop=["ALL"]`, `no-new-privileges`, `read_only` filesystems, PID limits, memory limits, network isolation, and tmpfs with `noexec`. For a competition where the threat model is clever students (not nation-state actors), this is sufficient.

### Redis as the universal glue

Redis serves five distinct roles:

| Role                          | Mechanism                      |
| ----------------------------- | ------------------------------ |
| Celery task broker            | List-based queue               |
| Verdict progress streaming    | Redis Streams (`XADD`/`XREAD`) |
| Per-user rate limiting        | `INCR` with TTL                |
| WebSocket concurrency control | Atomic `INCR`/`DECR` counters  |
| Leaderboard blind-mode cache  | Key with computed TTL          |

One dependency, five roles. In a resource-constrained deployment, this matters. Redis is also the only component the Celery worker and the FastAPI process both talk to directly (aside from Supabase), making it the natural coordination point.

### tmpfs volumes over disk

Submission data is ephemeral by nature — files are uploaded, validated, scored, and discarded. tmpfs is faster than disk, auto-cleans on reboot (no stale data survives restarts), and provides a natural resource ceiling. Two separate tmpfs volumes isolate concerns:

- **`submissions_vol`** (1GB) — used by the FastAPI process for security checks, cleaned up immediately after each check
- **`judging_vol`** (4GB) — used by the Celery worker for the full judging pipeline, cleaned up after each job

Resource exhaustion in one subsystem cannot affect the other. Both volumes use `noexec,nosuid,nodev` flags.

---

## The Trust Boundary

This is the single most important architectural concept in the system, and the one that was learned the hard way.

### The original mistake

In the first design, the scoring logic ran alongside user code inside the same container. The results (predictions, metadata) were communicated from the container to the backend through stdout and files written to a shared volume.

This failed. Participants discovered that the system read results from predictable file paths and stdout. They could overwrite the predictions file with perfect answers or inject fake metadata to manipulate their score. The communication channel between the sandbox and the business logic was the attack surface.

### The fix: scoring lives outside all containers

The architecture now enforces a hard rule: **anything that affects the verdict must run on the trusted side of the container boundary.**

```
┌─────────────────────────────────────────────────────────────┐
│                    UNTRUSTED (containers)                    │
│                                                             │
│  Verify → Extract → Build → Run                            │
│                                │                            │
│                    writes predictions.csv                    │
│                    writes metadata JSON                      │
│                                                             │
├─────────────────────── TRUST BOUNDARY ──────────────────────┤
│                                                             │
│                     TRUSTED (worker process)                 │
│                                                             │
│              Reads predictions + metadata                    │
│              Loads ground-truth labels                       │
│              Computes Macro F1                               │
│              Applies penalties                               │
│              Writes verdict to database                      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Ground-truth labels are never exposed to any container.** They exist only on the host filesystem, mounted read-only into the worker service — never into any ephemeral container. The runner container receives feature data only. It writes predictions to a file that the trusted scorer reads after the container exits.

The scorer (`scorer.py`) runs directly in the Celery worker process. It is never exposed to user code, user dependencies, or any user-controlled environment. It reads the ground-truth labels, validates prediction completeness, computes Macro F1 via sklearn, and applies the size and latency penalties.

This separation is non-negotiable. If you modify this system, do not move scoring back into a container.

---

## The Four-Phase Container Pipeline

Each submission passes through four container phases. They are separate containers (not stages in one container) because each requires different permissions, and the principle is **minimum privilege per phase**.

### Why four phases instead of one

A single container that unzips, installs dependencies, and runs code would need network access (for PyPI) and significant resources. But network access during code execution is a security risk — user code could exfiltrate data, phone home, or attack internal services. Splitting the pipeline lets each phase have exactly the permissions it needs and nothing more.

### Phase 0 — Verify (Security Sandbox)

Runs **before** the submission enters the Celery queue. Fail fast — don't waste worker time on malicious or malformed uploads.

| Property     | Value                                          | Rationale                          |
| ------------ | ---------------------------------------------- | ---------------------------------- |
| Image        | `dqjudge-verify` (Python 3.13-alpine, minimal) | Small attack surface, fast startup |
| Network      | `none`                                         | No reason to talk to anything      |
| Filesystem   | `read_only=True`                               | Only reads the zip, writes nothing |
| Memory       | 128MB                                          | Zip validation doesn't need more   |
| CPU          | 0.5 cores                                      | Sufficient for file inspection     |
| PIDs         | 64                                             | Prevents fork bombs                |
| tmpfs        | 10MB, `noexec,nosuid,nodev`                    | Minimal scratch space              |
| Capabilities | All dropped, `no-new-privileges`               | No privilege escalation possible   |

`verify.py` performs checks in this order:

1. **Magic bytes** — first 4 bytes must be `PK\x03\x04` (ZIP signature)
2. **Path traversal** — rejects `..`, absolute paths, dotfiles
3. **Zip bombs** — total uncompressed ≤ 500MB, per-file compression ratio ≤ 100:1 for files > 1KB
4. **Symlinks** — Unix external_attr bit check
5. **Structure** — all files must be at zip root, no nested directories
6. **Extension allowlist** — `.py`, `.txt`, `.json`, `.md`, `.csv` for text; `.joblib`, `.onnx`, `.pkl`, `.h5`, `.pb`, `.pt`, `.pth`, `.safetensors`, `.keras`, `.tflite`, `.bin` for models
7. **Binary masquerading** — text files have first 1KB scanned for null bytes
8. **Required files** — `solution.py`, `requirements.txt`, and exactly one `model.*` file

### Phase A — Extract

Securely unzips the submission and sanitizes `requirements.txt`.

| Property             | Value                             | Rationale                       |
| -------------------- | --------------------------------- | ------------------------------- |
| Image                | `python:3.10-slim-bookworm`       | Matches the runtime environment |
| Network              | `none`                            | Extraction needs no network     |
| Memory               | 128MB                             | Unzipping is lightweight        |
| CPU                  | 0.5 cores                         | Sufficient                      |
| tmpfs                | 100MB, `noexec,nosuid,nodev`      | Scratch space                   |
| Filesystem isolation | Only this job's directory mounted | No cross-job access             |

The extractor uses a **template-based script injection** pattern. The Python script is stored as a template with `{{variable}}` placeholders. At runtime, `fill_template()` performs string replacement and the filled script is passed as a `python -c` argument. This avoids mounting source code into user-accessible containers.

The `requirements.txt` sanitizer is a critical defense. It scans every line against a regex that catches dangerous pip options:

```
--extra-index-url    Could redirect to a malicious package index
--index-url          Could replace PyPI entirely
--find-links         Could point to a malicious local/remote path
--trusted-host       Could disable SSL verification
--no-binary          Would force source builds (see Builder section)
--pre                Could pull unstable/malicious pre-releases
--no-build-isolation Could escape pip's build sandbox
--config-settings    Could inject arbitrary build configuration
--global-option      Could pass flags to setup.py
--build-option       Could pass flags to setup.py build
--install-option     Could pass flags to setup.py install
```

Any match rejects the entire submission. Only plain package specifiers with optional version pins and comments are allowed.

### Phase B — Build

Installs user dependencies from the sanitized `requirements.txt`.

| Property | Value                                             | Rationale                                                               |
| -------- | ------------------------------------------------- | ----------------------------------------------------------------------- |
| Image    | `dqjudge-judge` (Python 3.10-slim + `uv`)         | `uv` is 10-100x faster than pip — speed matters at 400 submissions/hour |
| Network  | `dqjudge-builder-net` (outbound internet, no ICC) | Needs PyPI access, must not reach other containers                      |
| Memory   | 1GB                                               | ML dependencies are large                                               |
| CPU      | 1 core                                            | Compilation (if any) is CPU-intensive                                   |
| tmpfs    | 3GB, `noexec,nosuid,nodev`                        | Large dependency trees                                                  |

The network is a programmatically-created Docker bridge with `internal=False` (outbound internet allowed for PyPI) and `enable_icc=false` (blocks container-to-container traffic). This means the builder can download packages but cannot communicate with any other container on the host, including other builders running concurrently.

The install command uses **`--only-binary :all:`**, which is arguably the single most important security flag in the entire pipeline. It refuses to install any package from source distribution. This eliminates the entire attack surface of malicious `setup.py` scripts — which are potentially more dangerous than user code itself, because the builder has network access. A compromised `setup.py` with network access could exfiltrate data, install backdoors, or attack internal services.

### Phase C — Run

Executes the user's model against the feature dataset.

| Property | Value                                  | Rationale                                            |
| -------- | -------------------------------------- | ---------------------------------------------------- |
| Image    | `dqjudge-judge`                        | Same image as builder, consistent Python environment |
| Network  | `none`                                 | Code execution must be fully isolated                |
| Memory   | 1GB                                    | ML inference can be memory-intensive                 |
| CPU      | 1 core                                 | Fair and consistent measurement                      |
| tmpfs    | 100MB, `noexec,nosuid,nodev`           | Scratch space                                        |
| Volumes  | Job directory (rw), features data (ro) | Writes predictions, reads features. **No labels.**   |

The runner (`runner.py`) imports `solution.py` from user code and calls `preprocess(df)` → `load_model()` → `predict(df_processed, model)`. It measures model file size via `glob("model.*")` and `predict()` latency via `time.perf_counter()`. Results are written to `predictions.csv` and a metadata JSON file.

Function names in the runner are deliberately obfuscated (`run4r_8723`, `get_model_size_8e23tAf`) and the metadata filename is non-obvious (`x9f_7KqL2vR8mTz.json`). This discourages participants from reverse-engineering the measurement mechanism to game their score.

### Progressive network access

The four phases follow a strict pattern of minimum network privilege:

```
Verify:   none  →  Extract:  none  →  Build:  outbound only  →  Run:  none
```

The only phase with any network access is the builder, and only because it must reach PyPI. Even then, inter-container communication is blocked.

---

## Security Model

Security is not a feature — it is the precondition for the system's existence. Running untrusted code from 164 participants for 7 hours requires defense in depth.

### Authentication

All protected endpoints use `get_current_user()`, which extracts the Bearer token from the Authorization header and calls `db.auth.get_user(token)` — Supabase validates the JWT server-side. The backend never trusts a token without verification.

Registration is whitelist-gated at the database level. A Postgres trigger (`handle_new_user()`) fires on `auth.users` INSERT and checks the email against the `team_whitelist` table. Non-whitelisted emails raise an exception, blocking signup entirely. Approved emails are automatically linked to their pre-assigned team.

### Rate Limiting

Rate limits are per-user for authenticated endpoints and per-IP for public ones:

| Endpoint              | Limit                   | Key        |
| --------------------- | ----------------------- | ---------- |
| `POST /submissions`   | 1/minute                | User ID    |
| `GET /submissions/*`  | 10-20/minute            | User ID    |
| `GET /leaderboard`    | 10/minute               | IP address |
| `GET /admin/*`        | 30/minute               | User ID    |
| WebSocket connections | 10 new/minute, 1 active | User ID    |

The rate limiter performs **independent JWT verification** using Supabase's JWKS (JSON Web Key Set). It cannot call the async Supabase client (it runs in a synchronous middleware context), so it fetches the public keys from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` with a 5-minute TTL cache and a thread-safe refresh using a double-checked lock pattern.

This is not paranoia — it is necessary. Without cryptographic verification, an attacker could forge a JWT with an arbitrary `sub` claim and bypass per-user rate limits entirely, submitting as fast as they want under fake identities.

For HS256 tokens (legacy Supabase configurations), the limiter falls back to the `SUPABASE_JWT_SECRET` shared secret.

### WebSocket Guards

The verdict streaming WebSocket has its own layered protection:

1. **Authentication** — accepts the connection first (so it can send a clean close frame on failure), then verifies the JWT via header or query parameter
2. **Rate limiting** — 10 new connections per minute per user, tracked via Redis `INCR` with TTL
3. **Concurrency control** — maximum 1 active connection per user, tracked via Redis atomic counters
4. **Team ownership** — verifies the user's team owns the requested submission before streaming
5. **Idle timeout** — closes after 120 consecutive heartbeat cycles (~10 minutes) with no data

The concurrency counter uses a safety floor — `release_connection_slot` floors the counter at 0 via an explicit check. This prevents counter drift (from network errors or unclean disconnects) from permanently locking a user out of WebSocket connections.

### Container Hardening

Every ephemeral container runs with:

- **`cap_drop=["ALL"]`** — no Linux capabilities
- **`security_opt=["no-new-privileges"]`** — cannot gain privileges via setuid/setgid
- **Memory and CPU limits** — prevents resource exhaustion affecting other submissions or the host
- **PID limits** (on verify) — prevents fork bombs
- **tmpfs with `noexec,nosuid,nodev`** — temporary storage cannot execute binaries or create device files
- **Non-root user** — containers run as the worker's UID:GID, not root

### Database Hardening

Row-Level Security (RLS) is enforced on all tables:

- **`submissions`** — no INSERT/UPDATE/DELETE for `authenticated` role. All writes go through the backend using `service_role`.
- **`teams`** — `authenticated` users can only UPDATE `name` and `github_repo_link`. Score-related columns (`best_score`, `submissions_count`) cannot be modified by users.
- **`team_whitelist`** — `service_role` only for all operations. Users can SELECT their own entry.

RPC functions (`increment_submission_count`, `update_best_score`) are explicitly locked to `service_role` via `REVOKE` statements on `PUBLIC`, `authenticated`, and `anon`. This is defense-in-depth against client-side score manipulation — even if a user obtains the function name, they cannot call it.

Triggers protect data integrity:

- `protect_role_on_update` — blocks role column changes unless the caller is admin, `service_role`, or `postgres`
- `enforce_default_role_on_insert` — forces `role='user'` on insert for non-privileged callers

### Data Protection

- **Labels** — mounted only into the worker service, never into any ephemeral container
- **Logs** — a `RedactingFilter` masks token values in all log output (uvicorn, application, Celery)
- **API surface** — OpenAPI docs, Swagger UI, and ReDoc are all disabled in production
- **Per-job isolation** — containers see only their job's subdirectory, not the volume root. Two concurrent jobs cannot access each other's files.

### The Security Audit

Before the competition, [Salah Chafai](https://x-0r.com/) performed a penetration test of the platform. The audit uncovered critical issues — RLS policy gaps that allowed cross-team data access, RPC permission misconfigurations that could enable score manipulation, and several game-breaking exploits that, while not system-threatening, would have undermined competition fairness.

The findings drove a hardening sprint that resulted in:

- Column-level `GRANT` restrictions on the `teams` table
- `REVOKE` of scoring RPCs from all non-service roles
- WebSocket authentication and concurrency fixes
- Redis counter drift protections
- Multi-worker safety improvements

The audit was one of the most valuable steps in the entire development process. If you are running a competition with untrusted users, get someone adversarial to test it before go-live.

---

## Real-Time Verdict Streaming

Participants need to know what is happening with their submission. A silent queue is a bad experience. Evalda uses WebSocket connections backed by Redis Streams to deliver real-time progress updates.

### Why WebSocket + Redis Streams

Polling would multiply the load on every endpoint by the number of active submissions. Server-Sent Events (SSE) would work but have reconnection complexity and no built-in cursor model. Redis Streams provide:

- **Natural cursor semantics** — each message has a unique ID, and consumers can resume from any point
- **Fan-out** — multiple consumers can read the same stream independently
- **TTL** — streams auto-expire after 1 hour
- **Blocking reads** — `XREAD BLOCK` is efficient, no busy-waiting

### Publisher (Celery Worker)

The worker publishes progress milestones via `redis.xadd()`:

| Progress | Phase     | Message                         |
| -------- | --------- | ------------------------------- |
| 5%       | Setup     | Downloading submission...       |
| 15%      | Extractor | Validating submission...        |
| 30%      | Builder   | Installing your dependencies... |
| 55%      | Runner    | Running evaluation...           |
| 100%     | Complete  | Evaluation complete.            |

Terminal messages carry `status="accepted"` or `status="rejected"` with the full verdict data (score, F1, latency, size) or a human-readable rejection reason.

### Consumer (WebSocket Endpoint)

The `/verdict/stream/{submission_id}` endpoint:

1. Accepts the WebSocket connection
2. Authenticates the user
3. Checks rate limits and acquires a connection slot
4. Verifies team ownership of the submission
5. Enters the stream loop: `XREAD BLOCK 5000` with count 5
6. Sends each message as JSON, updates the cursor, resets the idle counter
7. On no data: sends a heartbeat, increments idle counter
8. On terminal status: closes the connection
9. After 120 idle cycles (~10 minutes): closes with timeout

### Stream Resumption

The `last_id` query parameter enables reconnection without message loss. A client that disconnects and reconnects passes the last message ID it received, and the stream picks up exactly where it left off. This leverages Redis Streams' native cursor model — no custom bookkeeping required.

---

## Leaderboard with Blind Mode

The leaderboard serves two purposes: motivation (seeing your rank climb) and fairness (preventing last-minute copying of top strategies).

### Anonymous by Design

The leaderboard is **anonymous** — each entry shows only a rank and a score. The only exception: if the request includes a valid JWT, the backend identifies the caller's team and reveals their team name. All other entries remain anonymous.

This prevents teams from identifying which scores belong to which competitors, eliminating targeted strategy copying.

### Blind Period

During the final hour of the competition (configurable via `BLIND_DURATION_HOURS`), the leaderboard freezes publicly. The mechanism:

1. The first request during the blind window queries the database and snapshots current rankings into a Redis key
2. The TTL extends past competition end to ensure stability
3. All subsequent requests during the blind period serve the cached snapshot
4. Outside the blind window, fresh data is served and stale cache is deleted

Scores are still recorded internally during the blind period — teams can still submit and see their own results. They just can't see how others are doing.

---

## Startup and Orchestration

### Multi-Worker Startup Coordination

FastAPI runs with 4 uvicorn workers, which are separate OS processes. Startup tasks (downloading validation data, seeding teams, creating the admin account) must run exactly once, not four times.

The solution uses `fcntl.flock()` on a lock file (`/tmp/.dqjudge_seed.lock`):

1. Each worker attempts to acquire an exclusive lock
2. The first worker to acquire it performs all one-time setup
3. It writes `"done"` to the lock file
4. Other workers detect this and skip

This is simpler and more reliable than process-level coordination through Redis or the database.

### Lazy Image Provisioning

`DockerService.ensure_image()` checks if an image exists locally before every container run. If missing, it either builds from a local Dockerfile or pulls from a registry. This means:

- No separate "build images" step in the deployment process
- First submission after a fresh deploy takes slightly longer (one-time image build)
- Subsequent submissions use the cached image

### Programmatic Network Creation

The builder network (`dqjudge-builder-net`) is created by the Docker SDK at runtime, not in `docker-compose.yml`. This keeps it separate from the compose-managed `app_network` and allows fine-grained configuration (`internal=False`, `enable_icc=false`) that's awkward to express in compose files.

### Background Janitor

A background `asyncio` task runs every 10 minutes:

1. **Container pruning** — removes stopped containers older than 5 minutes via the Docker SDK
2. **Storage cleanup** — calls the `get_expired_submissions` RPC to find objects older than 1 hour and deletes them from Supabase Storage

This prevents resource accumulation during long-running competitions.

---

## Known Limitations and Lessons Learned

This section exists because honest documentation is more useful than polished documentation.

### The `preprocess()` bypass

The scoring formula penalizes `predict()` latency. But the runner calls `preprocess(df)` → `load_model()` → `predict(df_processed, model)` sequentially, only timing `predict()`. Some participants realized they could move the entire inference pipeline into `preprocess()`, do all the heavy computation there, cache the result, and have `predict()` simply return the cached output — effectively bypassing the latency penalty entirely.

This was caught during the competition and those submissions were not considered for the final ranking, but it is a genuine design gap.

**Fix for v2:** Instrument and time all three functions individually, or restructure the runner so the entire execution is timed as a single unit. Alternatively, measure total container execution time rather than individual function calls.

### Scoring inside containers

The original design ran the scorer inside the same container as user code. Users discovered the communication channel (files on the shared volume) and could overwrite predictions with perfect answers. This was the single most critical architectural mistake, and fixing it produced the trust boundary design described above.

**Lesson:** Never place the verdict mechanism on the untrusted side of the sandbox boundary.

### The 1-minute downtime

Two brief maintenance windows were needed during the competition:

1. **Memory increase for builders** — some dependency trees (particularly ML frameworks with native extensions) exceeded the initial memory allocation. The builder's memory limit was increased from the original value to 1GB.
2. **Error message clarity** — some rejections produced cryptic messages that confused participants and generated support load. The error mapping in the Celery task was improved to give actionable guidance per phase.

Both were configuration changes, not code bugs. A more thorough load test with realistic submission patterns would have caught the memory issue pre-competition.

### What a v2 would improve

- **Timing measurement** — instrument all user functions, not just `predict()`
- **Container reuse** — pre-warm a pool of containers to reduce cold-start latency
- **Horizontal scaling** — multiple worker VMs behind a load balancer, with Redis Cluster
- **Submission diffing** — detect near-identical resubmissions and skip redundant evaluation
- **Observability** — structured logging, Prometheus metrics, distributed tracing
