import { createClient } from "@/lib/supabase/server";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { LeaderboardStats } from "@/components/leaderboard/leaderboard-stats";
import { LeaderboardLocked } from "@/components/leaderboard/leaderboard-locked";
import {
  isLeaderboardVisible,
  LEADERBOARD_REVEAL_DATE,
} from "@/lib/competition";

export default async function LeaderboardPage() {
  // Access request data (cookies) before calling new Date() to avoid Next.js prerender error
  const supabase = await createClient();

  if (!isLeaderboardVisible()) {
    return (
      <div className="flex-1 w-full flex flex-col gap-8 py-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
          <p className="text-muted-foreground">
            See how teams stack up against each other
          </p>
        </div>
        <LeaderboardLocked revealDate={LEADERBOARD_REVEAL_DATE!} />
      </div>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let currentTeamId: string | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("team_id")
      .eq("id", user.id)
      .single();

    currentTeamId = profile?.team_id ?? null;
  }

  // Fetch aggregate stats
  const { count: totalTeams } = await supabase
    .from("teams")
    .select("*", { count: "exact", head: true });

  const { data: statsData } = await supabase
    .from("teams")
    .select("best_score, submissions_count");

  const totalSubmissions = (statsData || []).reduce(
    (sum, team) => sum + team.submissions_count,
    0
  );

  const topScore = (statsData || []).reduce(
    (max, team) => Math.max(max, team.best_score),
    0
  );

  return (
    <div className="flex-1 w-full flex flex-col gap-8 py-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
        <p className="text-muted-foreground">
          See how teams stack up against each other
        </p>
      </div>

      <LeaderboardStats
        totalTeams={totalTeams || 0}
        totalSubmissions={totalSubmissions}
        topScore={topScore}
      />

      <LeaderboardTable currentTeamId={currentTeamId} />
    </div>
  );
}
