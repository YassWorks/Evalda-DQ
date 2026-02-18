"""
Singleton Supabase admin client (service-role).

Used server-side for:
  • Uploading submission zips to Storage
  • Inserting submission records
  • Querying profiles / teams
"""

from __future__ import annotations

from functools import lru_cache

from supabase import Client, create_client

from app.src.config import get_settings


@lru_cache
def get_supabase() -> Client:
    """Return a cached Supabase client authenticated with the service-role key."""
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


async def upload_submission(file_bytes: bytes, path: str) -> str:
    """
    Upload raw bytes to the submissions bucket.

    Parameters
    ----------
    file_bytes : bytes
        The raw zip content.
    path : str
        Object path inside the bucket, e.g. ``{team_id}/{submission_id}.zip``.

    Returns
    -------
    str
        The storage path that was written.
    """
    settings = get_settings()
    client = get_supabase()
    client.storage.from_(settings.supabase_bucket_name).upload(
        path=path,
        file=file_bytes,
        file_options={"content-type": "application/zip", "upsert": "false"},
    )
    return path


async def get_submission_signed_url(path: str, expires_in: int = 3600) -> str:
    """Return a time-limited signed URL for downloading a submission zip."""
    settings = get_settings()
    client = get_supabase()
    result = client.storage.from_(settings.supabase_bucket_name).create_signed_url(
        path, expires_in
    )
    return result["signedURL"]
