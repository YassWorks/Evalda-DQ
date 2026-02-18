from pathlib import Path
from fastapi import HTTPException, Depends

from app.utils.logger import get_logger
from app.src.settings.settings import settings
from app.src.services.security_service import (
    SecurityService,
    SecurityCheckError,
    get_security_service,
)
from app.src.services.worker.tasks import process_submission
from app.src.db.client import SupabaseDbDep
from supabase import AsyncClient


logger = get_logger(__name__)


class SubmissionsService:

    def __init__(self, db: AsyncClient, security_service: SecurityService):
        self.db = db
        self.security_service = security_service

    async def get_my_submissions(self, current_user):
        """Fetch all submissions for the current user."""
        logger.info(f"Fetching submissions for user: {current_user.id}")
        response = await (
            self.db.table("submissions")
            .select("*")
            .eq("user_id", current_user.id)
            .execute()
        )
        return response.data

    async def get_team_submissions(self, current_user, page: int = 1, page_size: int = 10):
        """Fetch paginated submissions for the current user's team."""
        team_id = await self._get_team_id(current_user)
        if team_id is None:
            logger.warning(
                f"User {current_user.id} is not part of any team. Cannot fetch team submissions."
            )
            raise HTTPException(status_code=400, detail="User must be part of a team.")

        from_index = (page - 1) * page_size
        to_index = from_index + page_size - 1

        response = await (
            self.db.table("submissions")
            .select("*", count="exact")
            .eq("team_id", team_id)
            .order("created_at", desc=True)
            .range(from_index, to_index)
            .execute()
        )
        return {
            "data": response.data,
            "total": response.count,
            "page": page,
            "page_size": page_size,
        }

    async def get_submissions_remaining(self, current_user):
        """Return how many submission attempts the current user's team has left."""
        team_id = await self._get_team_id(current_user)
        if team_id is None:
            raise HTTPException(status_code=400, detail="User must be part of a team.")

        response = await (
            self.db.table("teams")
            .select("submissions_count")
            .eq("id", team_id)
            .single()
            .execute()
        )
        used = response.data["submissions_count"]
        max_allowed = settings.MAX_SUBMISSIONS_PER_TEAM
        return {"remaining": max(0, max_allowed - used), "max": max_allowed}

    async def handle_submission(self, current_user, file):
        """
        Orchestrate the submission flow.
        1- get the file and ensure it's secure (sandboxed checks)
        2- store the file in storage
        3- create a record in the DB with status "pending"
        4- push the submission ID to the evaluation queue
        """
        logger.info(
            f"[SUBMISSION] Starting handle_submission for user: {current_user.id}"
        )

        # check if team has submissions left
        user_team_id = await self._get_team_id(current_user)
        if user_team_id is None:
            logger.warning(
                f"[SUBMISSION] Rejected: User {current_user.id} is not part of any team."
            )
            raise HTTPException(status_code=400, detail="User must be part of a team.")

        current_submission_count = (
            await self.db.table("teams")
            .select("submissions_count")
            .eq("id", user_team_id)
            .single()
            .execute()
        )

        submissions_left = (
            settings.MAX_SUBMISSIONS_PER_TEAM
            - current_submission_count.data["submissions_count"]
        )

        if submissions_left <= 0:
            logger.warning(
                f"[SUBMISSION] Rejected: User {current_user.id} has no submissions left in team {user_team_id}."
            )
            raise HTTPException(status_code=400, detail="No submissions left.")

        extension = Path(file.filename).suffix
        if extension != ".zip":
            logger.warning(
                f"[SUBMISSION] Rejected: Invalid file extension '{extension}' from user {current_user.id}"
            )
            raise HTTPException(status_code=400, detail="Only .zip files are accepted.")

        try:
            sub_id = await self._create_starter_submission_record(current_user)
            logger.info(
                f"[SUBMISSION] Created record: {sub_id} for user {current_user.id}"
            )
        except Exception as e:
            logger.error(
                f"[SUBMISSION] Failed to create record for user {current_user.id}: {e}"
            )
            raise HTTPException(500, "Could not create submission record.")

        try:
            logger.info(f"[{sub_id}] Running security checks...")
            await self._security_checks(file, sub_id)

            logger.info(f"[{sub_id}] Storing file to storage...")
            await self._store_file(file, sub_id, current_user)

            logger.info(f"[{sub_id}] Pushing to evaluation queue...")
            await self._push_to_queue(sub_id)

            logger.info(f"[{sub_id}] Submission successfully processed and queued.")

            return {"submission_id": sub_id}

        except SecurityCheckError as e:
            logger.warning(f"[{sub_id}] Submission rejected by security: {e.detail}")
            await self._mark_as_rejected(sub_id)
            raise e
        except HTTPException as e:
            logger.error(f"[{sub_id}] Submission failed with HTTP error: {e.detail}")
            await self._mark_as_rejected(sub_id)
            raise e
        except Exception as e:
            logger.error(
                f"[{sub_id}] Unexpected error during processing: {e}", exc_info=True
            )
            await self._mark_as_rejected(sub_id)
            raise HTTPException(500, "Processing failed.")

    async def _security_checks(self, file, sub_id):
        """Delegate to SecurityService for sandboxed file inspection."""
        await self.security_service.run_security_checks(file, sub_id)

    async def _mark_as_rejected(self, sub_id):
        """Update the submission record to 'rejected' status in case of any failure."""
        await self.db.table("submissions").update({"status": "rejected"}).eq(
            "id", sub_id
        ).execute()

    async def _create_starter_submission_record(self, current_user):
        """Create a DB record with status 'pending' to get a submission ID before file upload."""
        team_id = await self._get_team_id(current_user)
        response = await (
            self.db.table("submissions")
            .insert(
                {
                    "user_id": current_user.id,
                    "team_id": team_id,
                    "status": "pending",
                },
                returning="representation",
            )
            .execute()
        )
        if not response.data:
            raise Exception("Insert failed")
        return response.data[0]["id"]

    async def _store_file(self, file, sub_id, current_user):
        """Read the file in chunks and upload to storage, ensuring we don't exceed size limits."""
        await file.seek(0)
        total_size = 0
        file_content = bytearray()

        while True:
            chunk = await file.read(settings.CHUNK_SIZE)
            if not chunk:
                break
            total_size += len(chunk)
            if total_size > settings.MAX_UPLOAD_SIZE:
                raise HTTPException(413, "File size exceeds limit.")
            file_content.extend(chunk)

        team_id = await self._get_team_id(current_user)
        path = f"submissions/{team_id}/{sub_id}.zip"

        logger.debug(
            f"[{sub_id}] Uploading to bucket '{settings.SUBMISSIONS_BUCKET_NAME}' path: {path}"
        )

        try:
            await self.db.storage.from_(settings.SUBMISSIONS_BUCKET_NAME).upload(
                path,
                bytes(file_content),
                {"content-type": "application/zip"},
            )
        except Exception as e:
            logger.error(f"[{sub_id}] Storage upload failed: {e}", exc_info=True)
            raise HTTPException(500, "Failed to store submission.")

        try:
            await self.db.table("submissions").update({"s3_key": path}).eq(
                "id", sub_id
            ).execute()
        except Exception as e:
            logger.error(
                f"[{sub_id}] Failed to update DB record with s3_key: {e}", exc_info=True
            )
            raise HTTPException(500, "Failed to update submission record.")

        logger.info(f"[{sub_id}] Successfully uploaded to storage.")

    async def _get_team_id(self, current_user):
        """Fetch the team_id for the current user from the profiles table."""
        logger.debug(f"Fetching team_id for user: {current_user.id}")
        try:
            response = await (
                self.db.table("profiles")
                .select("team_id")
                .eq("id", current_user.id)
                .single()
                .execute()
            )
            return response.data["team_id"]
        except Exception as e:
            logger.error(f"Error fetching team_id for user {current_user.id}: {e}")
            raise HTTPException(500, "Could not fetch team information.")

    async def _push_to_queue(self, sub_id):
        """Push the submission ID to the evaluation queue."""
        job_id = str(sub_id)
        try:
            process_submission.delay(job_id)
            logger.info(f"[{sub_id}] Successfully pushed to evaluation queue.")

        except Exception as e:
            logger.error(f"[{sub_id}] Failed to push to evaluation queue: {e}")
            raise HTTPException(500, "Failed to queue submission for evaluation.")


def get_submission_service(
    db: SupabaseDbDep, security_service: SecurityService = Depends(get_security_service)
) -> SubmissionsService:
    """Dependency provider for SubmissionsService."""
    return SubmissionsService(db, security_service)
