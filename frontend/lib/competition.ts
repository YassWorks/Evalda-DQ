/**
 * Competition configuration constants.
 * Update these values to control competition timing.
 */

/**
 * The date/time after which the leaderboard becomes visible to participants.
 * Set to `null` to make the leaderboard always visible.
 *
 * Format: ISO 8601 string (UTC)
 */
export const LEADERBOARD_REVEAL_DATE: string | null = "2026-02-14T00:00:00Z";

/**
 * Check whether the leaderboard should be visible right now.
 */
export function isLeaderboardVisible(): boolean {
  if (!LEADERBOARD_REVEAL_DATE) return true;
  return new Date() >= new Date(LEADERBOARD_REVEAL_DATE);
}

/**
 * Get a human-readable string for when the leaderboard will be revealed.
 */
export function getLeaderboardRevealLabel(): string {
  if (!LEADERBOARD_REVEAL_DATE) return "";
  return new Date(LEADERBOARD_REVEAL_DATE).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
