from typing import Annotated
from supabase import AsyncClient, create_client, Client
from fastapi import Request, Depends, WebSocket
from app.src.settings.settings import settings
from app.utils.logger import get_logger


logger = get_logger(__name__)

_client: Client | None = None


async def get_db_client(request: Request) -> AsyncClient:
    """Dependency function to provide the singleton Supabase AsyncClient instance created at startup."""
    db = getattr(request.app.state, "db", None)
    if db is None:
        raise RuntimeError("Supabase client not initialized in app.state")
    return db


async def get_db_client_ws(websocket: WebSocket) -> AsyncClient:
    """Direct access to Supabase client from app.state (for WebSocket use)."""
    db = getattr(websocket.app.state, "db", None)
    if db is None:
        raise RuntimeError("Supabase client not initialized in app.state")
    return db


SupabaseDbDep = Annotated[AsyncClient, Depends(get_db_client)]
SupabaseDbDepWs = Annotated[AsyncClient, Depends(get_db_client_ws)]


def get_sync_client() -> Client:
    """Create a synchronous Supabase client for use outside FastAPI (e.g. Celery workers)."""
    global _client
    if _client is None:
        logger.info("Initializing standalone Supabase client for worker.")
        _client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
    return _client
