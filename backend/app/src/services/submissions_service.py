from fastapi import HTTPException, UploadFile
from app.src.db.client import db
from app.src.models.submission import SubmissionStatus
from app.src.settings.settings import settings
from app.utils.logger import get_logger

logger = get_logger(__name__)


def create_submission_record(user_id: str, team_id: str | None) -> str:
    response = (
        db.table("submissions")
        .insert(
            {
                "user_id": user_id,
                "team_id": team_id,
                "status": SubmissionStatus.PENDING.value,
            }
        )
        .execute()
    )

    if not response.data:
        logger.error("Failed to create submission record")
        raise HTTPException(
            status_code=500, detail="Failed to create submission record"
        )

    return response.data[0]["id"]


def reject_submission(submission_id: str, reason: str) -> None:
    db.table("submissions").update({"status": SubmissionStatus.REJECTED.value}).eq(
        "id", submission_id
    ).execute()

    logger.warning(f"Submission rejected: {submission_id} ({reason})")


def upload_submission_zip(submission_id: str, file: UploadFile) -> str:
    if not file.filename or not file.filename.lower().endswith(".zip"):
        raise HTTPException(status_code=400, detail="Only .zip submissions are allowed")

    file_bytes = file.file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Empty submission file")

    storage_path = f"{submission_id}/{file.filename}"
    upload_response = db.storage.from_(settings.SUBMISSIONS_BUCKET).upload(
        storage_path,
        file_bytes,
        {"content-type": "application/zip"},
    )

    if getattr(upload_response, "error", None):
        logger.error(
            f"Storage upload failed for {submission_id}: {upload_response.error}"
        )
        raise HTTPException(status_code=500, detail="Failed to upload submission")

    return storage_path


def mark_submission_processing(submission_id: str, s3_key: str) -> None:
    db.table("submissions").update(
        {"status": SubmissionStatus.PROCESSING.value, "s3_key": s3_key}
    ).eq("id", submission_id).execute()


def enqueue_submission(submission_id: str) -> None:
    logger.info(f"Queue submission {submission_id} for processing")


def submit_solution_flow(user_id: str, team_id: str | None, file: UploadFile) -> str:
    submission_id = create_submission_record(user_id, team_id)

    try:
        s3_key = upload_submission_zip(submission_id, file)
        mark_submission_processing(submission_id, s3_key)
        enqueue_submission(submission_id)
        return submission_id
    except HTTPException as exc:
        reject_submission(submission_id, exc.detail)
        raise
    except Exception as exc:
        reject_submission(submission_id, str(exc))
        logger.exception("Unexpected error during submission")
        raise HTTPException(status_code=500, detail="Failed to submit solution")
