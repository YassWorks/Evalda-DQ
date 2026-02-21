import asyncio
import fcntl
from contextlib import asynccontextmanager
from pathlib import Path

import redis.asyncio as aioredis
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from supabase import acreate_client
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.src.auth.limiter import limiter
from app.src.routers import submissions, verdict, leaderboard, admin
from app.src.settings.settings import settings
from app.utils.data import download_validation_data, download_team_data
from app.utils.janitor import background_janitor_loop
from app.utils.logger import get_logger
from app.utils.seeder import seed_teams, seed_admin

logger = get_logger(__name__)

_SEED_LOCK_PATH = Path("/tmp/.dqjudge_seed.lock")


async def _one_time_setup(db):
    """Downloads and seeds that must only run once across all uvicorn workers.

    Uses an exclusive file lock so the first worker does the work
    while the others wait and then skip.
    """
    lock_file = open(_SEED_LOCK_PATH, "a+")
    try:
        fcntl.flock(lock_file, fcntl.LOCK_EX)  # blocks until acquired

        lock_file.seek(0)
        if lock_file.read().strip() == "done":
            logger.info("One-time setup already completed by another worker, skipping.")
            return

        logger.info("Downloading validation data...")
        download_validation_data()
        logger.info("Validation data downloaded successfully.")

        logger.info("Downloading team data...")
        download_team_data(path="/app/data")
        logger.info("Team data downloaded successfully.")

        logger.info("Seeding teams and whitelist...")
        await seed_teams(db)
        logger.info("Team seeding step complete.")

        logger.info("Seeding admin user...")
        await seed_admin(db)
        logger.info("Admin user seeding step complete.")

        # Mark as complete so other workers skip
        lock_file.seek(0)
        lock_file.truncate()
        lock_file.write("done")
        lock_file.flush()
    finally:
        fcntl.flock(lock_file, fcntl.LOCK_UN)
        lock_file.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Creates a singleton Supabase client at app startup and stores it in app.state."""
    logger.info("Starting up the application...")

    try:
        # --- per-worker setup (db client, redis pool) ---
        app.state.db = await acreate_client(
            settings.SUPABASE_URL, settings.SUPABASE_KEY
        )
        logger.info("Supabase client created successfully.")

        app.state.redis_pool = aioredis.ConnectionPool.from_url(
            settings.REDIS_URL, decode_responses=True
        )
        logger.info("Redis connection pool created successfully.")

        # --- one-time setup (downloads, seeding) ---
        await _one_time_setup(app.state.db)

        # --- per-worker setup (rate limiter, janitor) ---
        app.state.limiter = limiter

        app.add_exception_handler(
            RateLimitExceeded, _rate_limit_exceeded_handler
        )  # will raise 429 too many requests

        janitor_task = asyncio.create_task(background_janitor_loop(app.state.db))

    except Exception as e:
        logger.error(f"Error during application startup: {e}")
        raise e

    yield  # <-- app runs here

    logger.info("Shutting down the application...")

    janitor_task.cancel()
    await app.state.redis_pool.disconnect()

    logger.info("Application shutdown complete.")


app = FastAPI(
    title="DO-judge-backend",
    lifespan=lifespan,
    openapi_url=None,
    docs_url=None,
    redoc_url=None,
)


app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=["*"])  # nginx


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(submissions.router)
app.include_router(verdict.router)
app.include_router(leaderboard.router)
app.include_router(admin.router)
