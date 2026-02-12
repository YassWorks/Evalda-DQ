from pathlib import Path
from fastapi import HTTPException, Depends

from app.utils.logger import get_logger
from supabase import Client
from app.src.db.client import db
from app.src.settings.settings import settings
from app.src.services.security_service import SecurityService, SecurityCheckError


logger = get_logger(__name__)


class SubmissionsService:

    def __init__(self, db: Client, security_service: SecurityService):
        self.db = db
        self.security_service = security_service

    async def handle_submission(self, current_user, file):
        """
        Orchestrate the submission flow.
        """
        logger.info(f"[SUBMISSION] Starting handle_submission for user: {current_user.id}")

        extension = Path(file.filename).suffix
        if extension != ".zip":
            logger.warning(f"[SUBMISSION] Rejected: Invalid file extension '{extension}' from user {current_user.id}")
            raise HTTPException(status_code=400, detail="Only .zip files are accepted.")

        try:
            sub_id = await self.create_starter_submission_record(current_user)
            logger.info(f"[SUBMISSION] Created record: {sub_id} for user {current_user.id}")
        except Exception as e:
            logger.error(f"[SUBMISSION] Failed to create record for user {current_user.id}: {e}")
            raise HTTPException(500, "Could not create submission record.")

        try:
            logger.info(f"[{sub_id}] Running security checks...")
            await self.security_checks(file, sub_id)

            logger.info(f"[{sub_id}] Storing file to storage...")
            await self.store_file(file, sub_id, current_user)

            logger.info(f"[{sub_id}] Pushing to evaluation queue...")
            await self.push_to_queue(current_user, sub_id)

            logger.info(f"[{sub_id}] Submission successfully processed and queued.")
            return {"submission_id": sub_id}

        except SecurityCheckError as e:
            logger.warning(f"[{sub_id}] Submission rejected by security: {e.detail}")
            self.mark_as_rejected(sub_id)
            raise e
        except HTTPException as e:
            logger.error(f"[{sub_id}] Submission failed with HTTP error: {e.detail}")
            self.mark_as_rejected(sub_id)
            raise e
        except Exception as e:
            logger.error(f"[{sub_id}] Unexpected error during processing: {e}", exc_info=True)
            self.mark_as_rejected(sub_id)
            raise HTTPException(500, "Processing failed.")

    async def security_checks(self, file, sub_id):
        """Delegate to SecurityService for sandboxed file inspection."""
        await self.security_service.run_security_checks(file, sub_id)

    def mark_as_rejected(self, sub_id):
        self.db.table("submissions").update({"status": "rejected"}).eq(
            "id", sub_id
        ).execute()

    async def create_starter_submission_record(self, current_user):
        response = (
            self.db.table("submissions")
            .insert({"user_id": current_user.id, "status": "pending"})
            .select("id")
            .single()
            .execute()
        )
        return response.data["id"]

    async def store_file(self, file, sub_id, current_user):
        file.file.seek(0)
        file_content = await file.file.read()
        team_id = await self.get_team_id(current_user)
        path = f"submissions/{team_id}/{sub_id}.zip"
        
        logger.debug(f"[{sub_id}] Uploading to bucket '{settings.SUBMISSIONS_BUCKET_NAME}' path: {path}")
        self.db.storage.from_(settings.SUBMISSIONS_BUCKET_NAME).upload(
            path, file_content, content_type="application/zip"
        )
        logger.info(f"[{sub_id}] Successfully uploaded to storage.")

    async def get_team_id(self, current_user):
        logger.debug(f"Fetching team_id for user: {current_user.id}")
        return (
            db.table("profiles")
            .select("team_id")
            .eq("user_id", current_user.id)
            .single()
            .execute()
            .data["team_id"]
        )

    async def push_to_queue(self, current_user, sub_id): ...


def get_db():
    return db


def get_security_service():
    return SecurityService()


def get_submission_service(
    db: Client = Depends(get_db), security_service=Depends(get_security_service)
) -> SubmissionsService:
    return SubmissionsService(db, security_service)
