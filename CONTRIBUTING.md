# Contributing

Evalda is open to contributions. Whether you're fixing a bug, improving documentation, or adding a feature, this guide will help you understand the codebase and make changes safely.

Before contributing, read [ARCHITECTURE.md](ARCHITECTURE.md) for the system design and [WORKFLOW.md](WORKFLOW.md) for the submission lifecycle. The architecture document in particular explains the _why_ behind each component — understanding it will save you from accidentally breaking a security invariant.

---

## Table of Contents

- [Development Setup](#development-setup)
- [Architecture Orientation](#architecture-orientation)
- [Where to Make Changes](#where-to-make-changes)
- [The Trust Boundary Rule](#the-trust-boundary-rule)
- [Making a Pull Request](#making-a-pull-request)
- [Coding Conventions](#coding-conventions)
- [Common Tasks](#common-tasks)

---

## Development Setup

### Prerequisites

- **Docker** and **Docker Compose** (the backend runs entirely in containers)
- **Node.js 18+** and **npm** (for the frontend)
- A **[Supabase](https://supabase.com)** project (free tier is sufficient for development)
- **Git**

### Backend

```bash
cd backend
cp .env.example .env
```

Fill in your `.env`:

- `SUPABASE_URL` and `SUPABASE_KEY` from your Supabase project settings
- `REDIS_PASSWORD` — any strong password (Redis runs locally in Docker)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — credentials for the seeded admin account
- `FEATURES_URL` / `LABELS_URL` / `TEAMS_URL` — URLs to your validation data and team config (can be local file URLs for development)

Start everything:

```bash
docker compose up --build
```

This starts four services:

- **Nginx** on port 8000 (reverse proxy)
- **Redis** (broker, cache, streams)
- **FastAPI backend** (4 uvicorn workers)
- **Celery worker** (concurrency=2)

On first startup, the backend automatically downloads validation data, seeds teams from `data/teams.json`, and creates the admin account. Docker images for the sandbox and judge containers are built lazily on the first submission.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
```

Set your Supabase credentials and backend URL, then:

```bash
npm run dev
```

The frontend runs on `http://localhost:3000`.

### Database

Apply migrations to your Supabase project:

```bash
supabase db push
```

Or apply the SQL files from `supabase/migrations/` manually in your Supabase dashboard's SQL editor, in chronological order.

### Verifying Your Setup

1. Register with an email that's in your `data/teams.json` whitelist
2. Log in and navigate to `/submit`
3. Upload a test submission (use the template from `backend/template/`)
4. Watch the verdict stream in real time
5. Check the leaderboard at `/leaderboard`
6. Log in as admin and check `/admin`

---

## Architecture Orientation

The backend has four layers. Know which one you're touching:

```
Routers (app/src/routers/)        ←  Thin. Auth + rate limiting + delegation.
Services (app/src/services/)      ←  All business logic lives here.
Worker (app/src/services/worker/) ←  Celery tasks. Orchestrates containers.
Containers (sandbox/, judge/)     ←  Untrusted execution environment.
```

**Routers** should never contain business logic. They authenticate, rate-limit, and call a service method.

**Services** are injected via FastAPI's `Depends()`. Each has a `get_*_service()` factory function. Services can compose other services.

**The worker** runs in a separate process. It shares no state with FastAPI except through Redis and Supabase. It uses synchronous code (Docker SDK is synchronous).

**Containers** run untrusted code. They are ephemeral, sandboxed, and destroyed after each use.

---

## Where to Make Changes

### Safe to modify

| Area                | Files                                                                           | Notes                                                 |
| ------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Scoring formula     | `backend/app/src/services/scorer.py`                                            | Runs in the trusted worker process                    |
| Runner logic        | `backend/judge/runner.py`                                                       | What gets executed inside the run container           |
| Submission format   | `backend/sandbox/verify.py`                                                     | Extension allowlist, required files, structure checks |
| Container resources | `backend/.env` or `settings.py`                                                 | Memory, CPU, timeout limits                           |
| Frontend UI         | `frontend/components/`, `frontend/app/`                                         | React components, pages                               |
| Database schema     | `supabase/migrations/`                                                          | Add new migrations, never edit existing ones          |
| Rate limits         | Router decorators + `backend/app/src/auth/limiter.py`                           | Adjust per-endpoint limits                            |
| Leaderboard rules   | `backend/app/src/services/leaderboard_service.py`                               | Blind mode, anonymity, ranking                        |
| Admin dashboard     | `backend/app/src/services/admin_service.py`, `backend/app/src/routers/admin.py` | Analytics, team views                                 |
| Error messages      | `backend/app/src/services/worker/tasks.py`                                      | Phase-specific rejection messages                     |

### Modify with extreme care

| Area                   | Files                                           | Why                                                                                                          |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Security sandbox       | `backend/sandbox/verify.py`                     | This is the first line of defense. A missed check means malicious files reach the pipeline.                  |
| Requirements sanitizer | `backend/app/src/services/scripts/extractor.py` | Blocks dangerous pip options. Missing one could allow supply-chain attacks.                                  |
| Container hardening    | `backend/app/src/services/docker_service.py`    | `cap_drop`, `no-new-privileges`, `read_only`, network mode. Weakening any of these is a security regression. |
| Auth / rate limiting   | `backend/app/src/auth/`                         | JWT verification, JWKS caching, per-user limits. Bugs here affect every endpoint.                            |
| RLS policies           | `supabase/migrations/`                          | Row-Level Security is the last line of defense on the database.                                              |

### Do not modify (without reading ARCHITECTURE.md first)

| Area                  | Why                                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scorer placement      | The scorer **must** run in the worker process, never in a container. This is the trust boundary. See [The Trust Boundary](ARCHITECTURE.md#the-trust-boundary). |
| Label mounting        | Labels are mounted only into the worker service. Never mount them into any ephemeral container.                                                                |
| `--only-binary :all:` | This flag prevents `setup.py` execution during dependency installation. Removing it opens a critical attack surface.                                           |
| RPC grants            | `increment_submission_count` and `update_best_score` are locked to `service_role`. Never grant these to `authenticated` or `anon`.                             |

---

## The Trust Boundary Rule

This is the single most important rule in the codebase:

> **Anything that affects the verdict must run on the trusted side of the container boundary.**

The trusted side is the Celery worker process. The untrusted side is everything inside ephemeral Docker containers.

- ✅ Scoring logic in the worker process
- ✅ Labels mounted only into the worker service
- ✅ Score persistence via `service_role` RPCs
- ❌ Scoring logic inside a container
- ❌ Labels mounted into any ephemeral container
- ❌ Score updates callable by `authenticated` users

If your change moves anything verdict-related closer to user code, stop and reconsider. Read [The Trust Boundary](ARCHITECTURE.md#the-trust-boundary) for the full story of why this rule exists.

---

## Making a Pull Request

### Before you start

1. Open an issue describing what you want to change and why
2. Fork the repository and create a branch from `main`
3. Read the relevant sections of ARCHITECTURE.md and WORKFLOW.md

### PR checklist

- [ ] I have read the [Architecture](ARCHITECTURE.md) and [Workflow](WORKFLOW.md) docs
- [ ] My change does not weaken container hardening (caps, network, read-only, resource limits)
- [ ] My change does not move scoring or labels into any container
- [ ] My change does not grant RPC or write access to `authenticated` or `anon` roles
- [ ] I have tested with a real submission end-to-end (if touching backend)
- [ ] I have added a migration file (not edited an existing one) if changing the schema
- [ ] Error messages are user-friendly and do not leak internal paths or secrets

### Commit messages

Use conventional commit format:

```
feat: add submission retry logic
fix: prevent counter drift on WebSocket disconnect
docs: clarify builder network configuration
chore: update base image to Python 3.14
```

---

## Coding Conventions

### Backend (Python)

- **Type hints** on all function signatures
- **Dependency injection** via FastAPI's `Depends()` — no global state in services
- **Annotated types** for dependency aliases (`SupabaseDbDep`, `RedisDep`)
- **Thin routers** — auth, rate limit, delegate to service. No business logic in routers.
- **Logging** via `get_logger(__name__)` — never `print()`
- **Error handling** — catch specific exceptions, log with context, raise `HTTPException` with user-safe messages
- **Secrets** — never log tokens. The `RedactingFilter` catches most cases, but be vigilant.

### Frontend (TypeScript)

- **Server components** by default, `"use client"` only when needed
- **Server actions** (`"use server"`) for backend API calls from the server
- **Direct fetch** only for file uploads (to bypass Vercel payload limits)
- **shadcn/ui** for components — don't reinvent standard UI patterns
- **TanStack Query** for client-side data fetching with pagination

### Database

- **Never edit existing migration files** — always create a new one
- **RLS on every table** — no table should be accessible without a policy
- **`service_role` for writes** — the backend writes to `submissions`, `teams`, and `team_whitelist` using `service_role`. Users should never have direct write access to these tables.

---

## Common Tasks

### Adding a new scoring metric

1. Modify `backend/judge/runner.py` to measure and write the new metric to the metadata JSON
2. Modify `backend/app/src/services/scorer.py` to read it and incorporate it into the formula
3. Add the column to the `submissions` table via a new migration
4. Update the worker task (`backend/app/src/services/worker/tasks.py`) to persist it
5. Update the stream payload to include it in the verdict
6. Update the frontend to display it

### Changing the submission format

1. Update `backend/sandbox/verify.py` — extension allowlist, required files, structure checks
2. Update `backend/app/src/services/scripts/extractor.py` if extraction logic changes
3. Update `backend/judge/runner.py` if the execution contract changes
4. Update `backend/template/` with the new participant template
5. Rebuild the sandbox image: delete the existing `dqjudge-verify` image and it will auto-rebuild

### Adding a new API endpoint

1. Add the route in the appropriate router (`backend/app/src/routers/`)
2. Add a rate limit decorator
3. Add auth (`Depends(get_current_user)` or `Depends(require_admin)`)
4. Create or extend a service for the business logic
5. Add Pydantic models in `backend/app/src/models/` for request/response validation

### Modifying container resources

All container limits are in `backend/app/src/settings/settings.py` and can be overridden via environment variables:

| Variable                  | Default  | What it controls                 |
| ------------------------- | -------- | -------------------------------- |
| `SANDBOX_MEM_LIMIT`       | `128m`   | Verify container memory          |
| `SANDBOX_CPU_QUOTA`       | `50000`  | Verify container CPU (half core) |
| `SANDBOX_TIMEOUT_SECONDS` | `30`     | Verify container timeout         |
| `JUDGE_MEM_LIMIT`         | `1g`     | Builder + Runner memory          |
| `JUDGE_CPU_QUOTA`         | `100000` | Builder + Runner CPU (1 core)    |
| `JUDGE_TIMEOUT_SECONDS`   | `120`    | Builder + Runner timeout         |

No code changes required — just update `.env` and restart.

---

## Questions?

Open an issue. If it's security-related, please report it privately.
