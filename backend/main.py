from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from supabase import acreate_client
from app.src.routers import submissions, verdict
from app.utils.logger import get_logger
from app.utils.data import download_validation_data
from app.src.settings.settings import settings
import redis.asyncio as aioredis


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

    except Exception as e:
        logger.error(f"Error creating Supabase client: {e}")
        raise e

    yield  # <-- app runs here

    logger.info("Shutting down the application...")
    await app.state.redis_pool.disconnect()


app = FastAPI(
    title="DO-judge-backend",
    lifespan=lifespan,
    openapi_url=None,
    docs_url=None,
    redoc_url=None,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(submissions.router)
app.include_router(verdict.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
