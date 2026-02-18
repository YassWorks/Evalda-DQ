import asyncio
from app.utils.logger import get_logger
from supabase import AsyncClient
import docker

logger = get_logger(__name__)

try:
    docker_client = docker.from_env()
except Exception as e:
    logger.error(f"Failed to initialize Docker client: {e}")
    docker_client = None


async def prune_docker_containers():
    """Prunes stopped docker containers using the Python SDK."""
    if not docker_client:
        logger.warning("Docker client not available, skipping prune.")
        return

    try:
        loop = asyncio.get_running_loop()

        result = await loop.run_in_executor(
            None, lambda: docker_client.containers.prune(filters={"until": "5m"})
        )

        reclaimed = result.get("SpaceReclaimed", 0)
        deleted_count = len(result.get("ContainersDeleted") or [])

        if deleted_count > 0:
            logger.info(
                f"Docker Janitor: Deleted {deleted_count} containers. Reclaimed {reclaimed} bytes."
            )

    except Exception as e:
        logger.error(f"Docker Janitor error: {e}")


async def prune_storage_files(db: AsyncClient):
    """Fetches expired files from DB and deletes them via Storage API."""
    try:
        response = await db.rpc("get_expired_submissions").execute()

        files_to_delete = [row["name"] for row in response.data]

        if not files_to_delete:
            return

        logger.info(
            f"Storage Janitor found {len(files_to_delete)} old files. Deleting..."
        )

        await db.storage.from_("submissions").remove(files_to_delete)

        logger.info(f"Storage Janitor deleted {len(files_to_delete)} files.")

    except Exception as e:
        logger.error(f"Storage Janitor error: {e}")


async def background_janitor_loop(db: AsyncClient):
    """Main loop for all background maintenance tasks."""
    logger.info("Background Janitor Service started.")

    while True:
        await prune_docker_containers()
        await prune_storage_files(db)

        await asyncio.sleep(600)  # 10 mins
