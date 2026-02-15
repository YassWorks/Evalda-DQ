import os
from typing import Annotated
from supabase import AsyncClient
from fastapi import Request, Depends

url: str = os.getenv("SUPABASE_URL")
key: str = os.getenv("SUPABASE_KEY")



def get_db_config():
    """Returns the Supabase URL and Key."""
    return {"url": url, "key": key}


async def get_db_client(request: Request) -> AsyncClient:
    """Dependency function to provide the singleton Supabase AsyncClient instance created at startup."""
    db = getattr(request.app.state, "db", None)
    if db is None:
        raise RuntimeError("Supabase client not initialized in app.state")
    return db


SupabaseDbDep = Annotated[AsyncClient, Depends(get_db_client)]
