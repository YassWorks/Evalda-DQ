# 🔴 Security Audit Report — DO-Judge

**Date:** 2025-07-18  
**Target:** Full-stack code review (Next.js 16 + FastAPI + Supabase + Docker sandbox pipeline)  
**Deployment:** Azure VM — 4 vCPU / 16 GB RAM / 64 GB disk  
**Load profile:** 160 concurrent users × 7 hours  

---

## Executive Summary

The system has a solid security architecture — sandboxed Docker execution, RLS, rate limiting, JWKS verification, input validation. However, this audit found **3 critical**, **5 high**, **4 medium**, and **5 low** severity issues that could cause service disruption, resource exhaustion, or data leakage under adversarial load.

---

## 🔴 CRITICAL — Service-Killing Bugs

### C1. Docker Image Rebuilt On EVERY Request (Confirmed DoS)

**File:** `backend/app/src/services/docker_service.py` lines 66-82  
**Impact:** Complete service meltdown under load  

The `ensure_image()` method has a TODO comment where the image-existence check is **commented out**. Every single submission triggers a full `docker build` of the sandbox image AND the judge image. Under 160 users, this means dozens of concurrent `docker build` calls, each consuming CPU/disk I/O.

```python
# TODO: remove comment when done
try:
#     self.client.images.get(image_name)
# except ImageNotFound:
    if operation == "build":
        ...
        self.client.images.build(path=str(build_context), tag=image_name, rm=True)
```

The sandbox image is rebuilt in `security_service.py` (per-upload), and the judge image is rebuilt **twice** per judging pipeline (`run_extractor` + `run_builder` or `run_runner` each call `_ensure_judge_image`). That's potentially **3-4 docker builds per submission**.

**Fix:** Uncomment the `images.get()` / `ImageNotFound` guard:
```python
try:
    self.client.images.get(image_name)
except ImageNotFound:
    if operation == "build":
        ...
```

---

### C2. Race Condition: Submission Limit Bypass (TOCTOU)

**File:** `backend/app/src/services/submissions_service.py` lines 94-115  
**Impact:** Teams can exceed their 20-submission limit  

The submission count is checked with a SELECT, but the increment happens later in the Celery worker (`tasks.py:156`) via `increment_submission_count` RPC. Between the check and the increment, a team's 4 members could each fire a submission simultaneously, all seeing "1 submission left" and all getting through.

Timeline:
```
User A: SELECT submissions_count → 19 (1 left) → proceeds
User B: SELECT submissions_count → 19 (1 left) → proceeds
User C: SELECT submissions_count → 19 (1 left) → proceeds
... all 3 get queued, increment happens in worker later
```

**Fix:** Use `SELECT ... FOR UPDATE` or an atomic `UPDATE ... SET submissions_count = submissions_count + 1 WHERE submissions_count < MAX RETURNING submissions_count` in a single DB call at submission time (not in the worker). The worker should not be the one incrementing the count.

---

### C3. WebSocket Authentication Before Accept — Silently Broken

**File:** `backend/app/src/routers/verdict.py` lines 30-35  
**Impact:** All WebSocket connections fail, or auth is never checked depending on framework behavior  

The router calls `authenticate_websocket(websocket, db)` **before** `websocket.accept()`. The `authenticate_websocket` function's docstring even says "call AFTER websocket.accept()". However, the actual code only reads `websocket.headers` and `websocket.query_params`, which are available pre-accept in FastAPI (they come from the HTTP upgrade request). So this actually works — but there's a second bug:

The `ws_guard.check_rate_limit()` and `ws_guard.acquire_connection_slot()` are called **before** `websocket.accept()`. If rate limiting rejects the user, the code calls `websocket.close()` — but you can't close a WebSocket that was never accepted. This will raise a `RuntimeError` in Starlette.

When the user IS accepted, `websocket.accept()` happens inside a `try` block, but the `finally` block always calls `release_connection_slot()` — even if accept was never reached (e.g., if rate limiting failed). This **decrements the counter below zero**, permanently locking the user out.

**Fix:** Restructure the flow:
```python
await websocket.accept()
user = await authenticate_websocket(websocket, db)
if not user:
    await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    return  # don't release slot since none acquired
# ... rate limit & acquire slot AFTER accept
```
And ensure `release_connection_slot` only runs if a slot was actually acquired.

---

## 🟠 HIGH — Exploitable or Service-Degrading

### H1. `ProxyHeadersMiddleware` with `trusted_hosts=["*"]` — IP Spoofing

**File:** `backend/main.py` line 92  
**Impact:** Rate limiting bypass, log poisoning  

`trusted_hosts=["*"]` means ANY client can set `X-Forwarded-For` headers and the middleware will trust them. An attacker can rotate forged IPs to bypass the `10/minute` IP-based rate limit on the leaderboard endpoint (which uses `get_remote_address`). The per-user JWT-keyed rate limiter on other endpoints isn't affected — but leaderboard scraping becomes unlimited.

**Fix:** `trusted_hosts=["nginx", "dq-nginx", "127.0.0.1"]` or more precisely the Docker network IPs of nginx.

---

### H2. WebSocket Guard Counter Drift — Permanent Lockout

**File:** `backend/app/src/auth/ws_guard.py` `release_connection_slot()`  
**Impact:** Users permanently locked out of verdict streaming  

The `release_connection_slot` method always decrements `ws_active:{user_id}` with no floor check. If an exception occurs after rate-limit check but before slot acquisition, or if `release` is called twice (e.g., an exception in stream_service causes both the inner and outer cleanup to run), the counter goes negative. Once negative, `incr()` returns 0, then 1 — which means the user can connect — but any additional error pushes it negative again, creating a cycle.

Also: if Redis restarts during the competition, all `ws_active:*` keys vanish but users' sessions are still tracked as "active" in application memory. The reverse scenario is fine.

**Fix:** Use `DECR` + floor guard:
```python
async def release_connection_slot(self, user_id: str):
    key = f"ws_active:{user_id}"
    val = await self.redis.decr(key)
    if val < 0:
        await self.redis.set(key, 0)
```
Or better: track actual connection IDs with a Redis SET + `SREM`.

---

### H3. Single Uvicorn Worker — Throughput Bottleneck

**File:** `backend/compose.yml` and `compose.prod.yml`  
**Impact:** Severe latency under 160 users, potential request timeouts  

The backend runs `uvicorn main:app --host 0.0.0.0 --port 8000 --ws websockets` — a **single async worker process**. While async can handle concurrency, Python's GIL means CPU-bound operations (JWT verification, Pydantic serialization) are serialized. With 160 concurrent users, each sending submissions and polling WebSockets, a single process will saturate.

Celery is set to `--concurrency=2`, but each job spawns multiple Docker containers sequentially (extractor → builder → runner). With 160 users, the queue will back up severely.

**Fix:**
- Uvicorn: `--workers 4` (one per vCPU)
- Celery: `--concurrency=3` minimum (limited by 4 vCPUs and Docker overhead)
- Add `--worker-class uvicorn.workers.UvicornWorker` if using gunicorn

---

### H4. Redis Has No `maxmemory` — OOM Crash Vector

**File:** `backend/redis/redis.conf`  
**Impact:** Redis OOM → entire system goes down (Celery, WS guard, streams, leaderboard cache)  

Redis config has no `maxmemory` or `maxmemory-policy` setting. Each submission creates a Redis stream (`verdict_stream:{id}`) with a 1-hour TTL. With 160 users over 7 hours, that's potentially thousands of streams accumulating. On 16GB shared RAM (with Docker, Celery, Next.js, etc.), Redis could consume all memory.

**Fix:**
```
maxmemory 512mb
maxmemory-policy allkeys-lru
```

---

### H5. tmpfs Exhaustion Causes Cascading Failures

**File:** `compose.yml` volumes  
**Impact:** All submissions fail simultaneously  

The `submissions_vol` tmpfs is 1GB and `judging_vol` is 4GB. Both are backed by RAM. With `MAX_UPLOAD_SIZE=50MB` and concurrent submissions, 20 concurrent uploads could fill the submissions tmpfs. The judging tmpfs has builder-installed deps (potentially hundreds of MB each) for concurrent jobs.

If tmpfs fills, ALL pending submissions fail — not just the one that caused it. The cleanup in `finally` blocks helps, but concurrent failures can cascade.

On 16GB RAM: 4GB (judging tmpfs) + 1GB (submissions tmpfs) + Redis + Docker containers + OS = tight.

**Fix:**
- Reduce `MAX_UPLOAD_SIZE` to 10-20MB (ML models shouldn't need 50MB for this task)
- Set `JUDGING_TMPFS_SIZE=2G` and `SUBMISSIONS_TMPFS_SIZE=512M`
- Add an admission controller: check available tmpfs space before accepting a new submission

---

## 🟡 MEDIUM

### M1. `extractor.py` Uses `zipfile.extractall()` — No Path Validation

**File:** `backend/app/src/services/scripts/extractor.py` line 17  
**Impact:** Path traversal within the container sandbox  

The extractor template does `zf.extractall(CODE_DIR)` without using the sanitized member names. While `verify.py` checks for `..` in filenames, `extractall` can be tricked with specially crafted zip entries that bypass string-level checks on some platforms. The container runs with `network_mode=none` and minimal privileges, so exploitation is contained — but it could overwrite `/sandbox/submission.zip` or other sandbox files.

**Fix:** Use member-by-member extraction with `zf.extract(info, CODE_DIR)` after validating `os.path.realpath(target).startswith(CODE_DIR)`.

---

### M2. Supabase Service Key Exposure Risk

**File:** `backend/.env`  
**Impact:** Full database admin access if key leaks  

The `SUPABASE_KEY` value (`sb_secret_qEgWCh2lg7Dw-KHRiM1_hw_6Z1zSh1f`) appears to be a **service_role** key (based on the `sb_secret` prefix and how it's used with `admin.create_user`). This key bypasses all RLS policies. It's not in git (gitignored), but:

1. It's bind-mounted via `.:/app` in compose — the entire backend dir including `.env` is inside the container
2. If any user code could escape the sandbox (unlikely but possible), they'd reach the Docker socket and could inspect env vars
3. Google Drive URLs for data downloads are hardcoded and public

**Fix:** 
- Use Docker secrets or Azure Key Vault instead of env files
- Ensure `.env` is excluded from bind mounts (use explicit COPY in Dockerfile for prod)

---

### M3. Builder Network Allows Outbound Internet — Dependency Confusion Attack

**File:** `backend/app/src/services/docker_service.py` `ensure_builder_network()`  
**Impact:** Malicious package installation, data exfiltration via PyPI

The builder phase runs `uv pip install -r requirements.txt` with internet access (for PyPI). An attacker could:
1. List a malicious package that runs code during `setup.py` installation
2. `--only-binary :all:` in `builder.sh` mitigates this significantly by refusing source distributions
3. But `uv` with `--only-binary :all:` still downloads and unpacks wheels, which can contain `.pth` files or native extensions

**Fix:** This is partially mitigated by `--only-binary :all:`. For maximum safety, add a PyPI allowlist or use a private PyPI mirror with only approved packages.

---

### M4. No Request Body Size Limit at FastAPI Level

**File:** `backend/main.py`  
**Impact:** Slowloris-style memory exhaustion  

Nginx sets `client_max_body_size 55M` which helps, but if the backend is accessed directly (bypassing nginx), there's no limit. The `_store_file` method reads in 1MB chunks and checks against 50MB — but the file is also read in `security_service.handle_upload_stream()` before that. Two reads of the same file body happen per submission.

**Fix:** Add `--limit-max-request-size` to uvicorn or use a FastAPI middleware that limits body size.

---

## 🟢 LOW

### L1. `FRONTEND_URL` Defaults to `"*"` — Open CORS

**File:** `backend/app/src/settings/settings.py` line 75  
**Impact:** Any website can make authenticated API calls if a user visits it  

The default `FRONTEND_URL = "*"` means CORS allows all origins. This is set to the real URL in production `.env`, but if the env var is ever missing, CORS opens wide.

**Fix:** Remove the `"*"` default; crash hard if `FRONTEND_URL` is not set.

---

### L2. Admin Page Authorization is Frontend-Only (SSR Check)

**File:** `frontend/app/admin/page.tsx`  
**Impact:** Low — the backend doesn't have admin-specific endpoints that lack auth  

The admin page checks `profile.role !== "admin"` server-side and redirects. The actual admin panels (`AdminUsersPanel`, `AdminTeamsPanel`) query Supabase directly with the user's session. RLS properly restricts access. This is fine — noted for completeness.

---

### L3. WebSocket Token in Query String — Logged in URL

**File:** `frontend/hooks/use-verdict-stream.ts` line 100  
**Impact:** Token leakage in server logs, browser history, intermediary proxies  

```js
const url = `${WS_BASE_URL}/verdict/stream/${submissionId}?token=${encodeURIComponent(accessToken)}`
```

The JWT is passed as a query parameter. Nginx access logs are off (`access_log off`), which helps, but the token could appear in browser dev tools, proxy logs, or error reports.

**Fix:** Send the token as the first WS message after connection, or use a short-lived ticket exchanged via HTTP first.

---

### L4. `download_validation_data()` Uses HTTP (Google Drive) — MITM

**File:** `backend/app/utils/data.py`  
**Impact:** Poisoned training/validation data  

Data is downloaded from Google Drive URLs at startup over HTTPS (good), but there's no checksum verification. If the Google Drive file is replaced (e.g., account compromise), the scoring labels change silently.

**Fix:** Add SHA256 checksum verification after download.

---

### L5. Celery Result Backend on Same Redis — Noisy Neighbor

**File:** `backend/app/src/services/worker/worker.py`  
**Impact:** Celery result metadata accumulates in the same Redis instance as streams/cache  

Celery stores task results in the same Redis DB (`/0`). With hundreds of tasks, this adds memory pressure to the same Redis instance used for WS streams and leaderboard cache.

**Fix:** Use a separate Redis DB (e.g., `/1`) for Celery results, or set `result_expires=300` to auto-cleanup.

---

## 📊 Capacity Analysis for 160 Users × 7 Hours on 4 vCPU / 16 GB

| Resource | Current Config | Est. Peak Usage | Status |
|---|---|---|---|
| RAM (total) | 16 GB | ~14.5 GB | ⚠️ TIGHT |
| → judging tmpfs | 4 GB | 4 GB (from RAM) | ⚠️ |
| → submissions tmpfs | 1 GB | 1 GB (from RAM) | ⚠️ |
| → Redis (no limit) | unbounded | 200-500 MB | 🔴 |
| → Docker containers (2 concurrent) | 2×1 GB max | 2 GB peak | ⚠️ |
| → OS + Docker daemon + Nginx | ~2 GB | 2 GB | |
| → FastAPI + Celery | ~1 GB | 1 GB | |
| CPU (4 cores) | | | ⚠️ TIGHT |
| → Uvicorn (1 worker) | 1 core | saturated | 🔴 |
| → Celery (2 concurrent) | 2 core-equivalents | Docker jobs are the real bottleneck | ⚠️ |
| → Docker builds per request | 3-4 builds/submission | 🔴 C1 makes this unsustainable | 🔴 |
| Disk (64 GB) | | ~15 GB with Docker images | ✅ OK |
| Max submissions/hr | ~120 (Celery throughput) | 160 users → ~20-40 subs/hr realistic | ✅ OK if C1 fixed |

### Key Bottleneck: Docker Image Rebuilds (C1)

With C1 unfixed, each submission triggers 3-4 `docker build` commands. A `docker build` of the judge image (with `apt-get`, `uv pip install`) takes 30-60 seconds and consumes significant CPU/IO. With 2 concurrent Celery workers and a queue of 10+ submissions, the system will grind to a halt within minutes of peak load.

---

## 🛠️ Recommended Fix Priority

| Priority | Issue | Effort | Impact if Unfixed |
|---|---|---|---|
| 🔴 **NOW** | C1 — Docker image rebuild loop | 2 min | System unusable under load |
| 🔴 **NOW** | C2 — Submission limit TOCTOU race | 30 min | Teams exceed limits |
| 🔴 **NOW** | C3 — WebSocket flow (accept/auth/guard order) | 20 min | WS connections fail or leak |
| 🟠 **Before deploy** | H3 — Single uvicorn worker | 2 min | Latency spikes |
| 🟠 **Before deploy** | H4 — Redis maxmemory | 2 min | OOM crash |
| 🟠 **Before deploy** | H1 — ProxyHeaders trusted_hosts | 2 min | Rate limit bypass |
| 🟠 **Before deploy** | H2 — WS guard counter drift | 10 min | User lockouts |
| 🟠 **Before deploy** | H5 — tmpfs sizing | 5 min | Cascading failures |
| 🟡 Later | M1-M4 | varies | Contained risk |
| 🟢 Low | L1-L5 | varies | Minor |

---

## Appendix: What's Done Well

- ✅ JWKS-based JWT verification (not just trusting Supabase SDK)
- ✅ Per-user rate limiting keyed to verified JWT `sub` claim
- ✅ Docker sandboxing with `cap_drop=["ALL"]`, `no-new-privileges`, `read_only`, `pids_limit`
- ✅ tmpfs volumes with `noexec,nosuid,nodev`
- ✅ RLS on all tables with role-based policies
- ✅ `increment_submission_count` and `update_best_score` restricted to `service_role`
- ✅ Team column update restricted to `name, github_repo_link` only
- ✅ Zip bomb detection (compression ratio + total size)
- ✅ Symlink detection in zip validation
- ✅ `requirements.txt` sanitization (blocking `--extra-index-url` etc.)
- ✅ `--only-binary :all:` in builder (blocks source distributions)
- ✅ Redis dangerous commands renamed away
- ✅ Nginx security headers, SSL, server_tokens off
- ✅ OpenAPI/docs/redoc endpoints disabled
- ✅ Celery `task_acks_late=True` for crash safety
- ✅ Stream authorization (team_id ownership check before streaming)
