from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from supabase import acreate_client
from app.src.routers import submissions, verdict, leaderboard
from app.utils.logger import get_logger
from app.utils.data import download_validation_data, download_team_data
from app.utils.seeder import seed_teams, seed_admin
from app.src.settings.settings import settings
import redis.asyncio as aioredis
import asyncio
from app.utils.janitor import background_janitor_loop
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.src.auth.limiter import limiter
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware


logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Creates a singleton Supabase client at app startup and stores it in app.state."""
    logger.info("Starting up the application...")

    try:
        # create the db client and redis pool and store them in app.state for global access
        app.state.db = await acreate_client(
            settings.SUPABASE_URL, settings.SUPABASE_KEY
        )
        logger.info("Supabase client created successfully.")

        app.state.redis_pool = aioredis.ConnectionPool.from_url(
            settings.REDIS_URL, decode_responses=True
        )
        logger.info("Redis connection pool created successfully.")

        # download validation data to a shared volume
        logger.info("Downloading validation data...")
        download_validation_data(path="/mnt/valid_data")
        logger.info("Validation data downloaded successfully.")

        # download team data to a shared volume
        logger.info("Downloading team data...")
        download_team_data(path="/app/data")
        logger.info("Team data downloaded successfully.")

        # seed teams and whitelist from data/teams.json
        logger.info("Seeding teams and whitelist...")
        await seed_teams(app.state.db)
        logger.info("Team seeding step complete.")
        
        # seed admin user
        logger.info("Seeding admin user...")
        await seed_admin(app.state.db)
        logger.info("Admin user seeding step complete.")

        # register the rate limiter
        app.state.limiter = limiter

        app.add_exception_handler(
            RateLimitExceeded, _rate_limit_exceeded_handler
        )  # will raise 429 too many requests

        # register janitor task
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
