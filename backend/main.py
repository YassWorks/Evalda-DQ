"""
DO-judge — FastAPI application entry point.

Start the server with:
    uvicorn main:app --reload --port 8000
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.src.config import get_settings
from app.src.dependencies import close_redis, init_redis
from app.src.routes.submit import router as submit_router
from app.src.routes.stream import router as stream_router


# ── Lifespan ────────────────────────────────────────────────


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application-level resources (Redis pool, etc.)."""
    await init_redis()
    yield
    await close_redis()


# ── App ─────────────────────────────────────────────────────

settings = get_settings()

app = FastAPI(
    title="DO-judge API",
    description="Automated code competition judging platform",
    version="0.1.0",
    lifespan=lifespan,
)

# ── CORS ────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["X-Submission-Id"],
)

# ── Routers ─────────────────────────────────────────────────

app.include_router(submit_router)
app.include_router(stream_router)


# ── Health check ────────────────────────────────────────────


@app.get("/health", tags=["meta"])
async def health():
    return {"status": "ok"}
