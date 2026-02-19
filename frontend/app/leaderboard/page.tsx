import { getLeaderboard } from "@/lib/actions/leaderboard";
import { LeaderboardContent } from "@/components/leaderboard/leaderboard-content";
import { LeaderboardSkeleton } from "@/components/leaderboard/leaderboard-skeleton";
import { Suspense } from "react";

async function LeaderboardLoader() {
  let initialData;
  try {
    initialData = await getLeaderboard();
  } catch {
    initialData = {
      competition_start: null,
      competition_end: null,
      blind_start: null,
      is_blind: false,
      leaderboard: [],
    };
  }

  return <LeaderboardContent initialData={initialData} />;
}

export default function LeaderboardPage() {
  return (
    <main className="flex-1 w-full flex flex-col items-center min-h-screen">
      <div className="w-full max-w-3xl px-4 sm:px-5 py-6 sm:py-10 space-y-2">
        <div className="text-center space-y-1 mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Leaderboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Live rankings for all participating teams
          </p>
        </div>

        <Suspense fallback={<LeaderboardSkeleton />}>
          <LeaderboardLoader />
        </Suspense>
      </div>
    </main>
  );
}
