import json
from pathlib import Path
from supabase import AsyncClient
from app.utils.logger import get_logger

logger = get_logger(__name__)

TEAMS_FILE = Path(__file__).resolve().parent.parent.parent / "data" / "teams.json"


async def seed_teams(db: AsyncClient) -> None:
    """
    Seed teams and whitelist from data/teams.json.

    Idempotent: skips teams whose name already exists,
    skips whitelist entries whose email already exists.
    """
    if not TEAMS_FILE.exists():
        logger.warning(f"Teams file not found at {TEAMS_FILE} — skipping seed.")
        return

    with open(TEAMS_FILE) as f:
        teams_data = json.load(f)

    if not teams_data:
        logger.warning("teams.json is empty — nothing to seed.")
        return

    logger.info(f"Seeding {len(teams_data)} teams from {TEAMS_FILE}...")

    for entry in teams_data:
        name = entry["name"].strip()
        leader_email = entry["leader_email"].strip().lower()
        member_emails = [
            e.strip().lower() for e in entry.get("members", []) if e.strip()
        ]

        existing = await (
            db.table("teams").select("id").eq("name", name).maybe_single().execute()
        )

        # -- skip existing records --
        if not (existing and existing.data):
            # create team (creator_id is NULL until leader signs up)
            result = await (
                db.table("teams")
                .insert({"name": name}, returning="representation")
                .execute()
            )
            team_id = result.data[0]["id"]

        # build whitelist entries
        all_emails = [(leader_email, True)] + [(e, False) for e in member_emails]

        for email, is_leader in all_emails:
            existing_entry = await (
                db.table("team_whitelist")
                .select("email")
                .eq("email", email)
                .maybe_single()
                .execute()
            )
            if existing_entry and existing_entry.data:
                continue

            await (
                db.table("team_whitelist")
                .insert(
                    {
                        "email": email,
                        "team_id": team_id,
                        "is_leader": is_leader,
                    }
                )
                .execute()
            )

    logger.info("Team seeding complete.")


def seed_admin(db: AsyncClient) -> None:
    """Seeding admin user with email from settings.ADMIN_EMAIL and password from settings.ADMIN_PASSWORD."""
    ...
