from typing import Annotated
from supabase import AsyncClient
from fastapi import Request, Depends


async def get_db_client(request: Request) -> AsyncClient:
    """Dependency function to provide the singleton Supabase AsyncClient instance created at startup."""
    db = getattr(request.app.state, "db", None)
    if db is None:
        raise RuntimeError("Supabase client not initialized in app.state")
    return db


def get_supabase_client(app) -> AsyncClient:
    """Direct access to Supabase client from app.state (for WebSocket use)."""
    db = getattr(app.state, "db", None)
    if db is None:
        raise RuntimeError("Supabase client not initialized in app.state")
    return db


SupabaseDbDep = Annotated[AsyncClient, Depends(get_db_client)]
