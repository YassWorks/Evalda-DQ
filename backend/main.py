from fastapi import FastAPI
from contextlib import asynccontextmanager
from supabase import AsyncClient, acreate_client
from app.src.routers import submissions
from app.src.db.client import get_db_config
from app.utils.logger import get_logger


logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Creates a singleton Supabase client at app startup and stores it in app.state."""
    logger.info("Starting up the application...")

    try:
        db_config = get_db_config()
        app.state.db = await acreate_client(db_config["url"], db_config["key"])
        logger.info("Supabase client created successfully.")
    except Exception as e:
        logger.error(f"Error creating Supabase client: {e}")
        raise e

    yield

    logger.info("Shutting down the application...")


app = FastAPI(
    title="DO-judge-backend",
    lifespan=lifespan,
    openapi_url=None,
    docs_url=None,
    redoc_url=None,
)

app.include_router(submissions.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}
