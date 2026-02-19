"use client";

import { useQuery } from "@tanstack/react-query";
import { getLeaderboard } from "@/lib/actions/leaderboard";
import { Podium } from "./podium";
import { LeaderboardTable } from "./leaderboard-table";
import { CompetitionStatus } from "./competition-status";
import { LeaderboardSkeleton } from "./leaderboard-skeleton";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { LeaderboardResponse } from "@/lib/types";

export function LeaderboardContent({
  initialData,
}: {
  initialData: LeaderboardResponse;
}) {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => getLeaderboard(),
    initialData,
    staleTime: 30_000, // 30 seconds before going stale
    refetchOnWindowFocus: false,
  });

  if (isLoading) return <LeaderboardSkeleton />;

  if (isError) {
    return (
      <Card className="w-full p-8 flex flex-col items-center gap-4 text-center">
        <AlertCircle className="w-10 h-10 text-destructive" />
        <div>
          <p className="font-semibold">Failed to load leaderboard</p>
          <p className="text-sm text-muted-foreground mt-1">
            {error instanceof Error ? error.message : "Something went wrong."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="w-4 h-4 mr-1" />
          Retry
        </Button>
      </Card>
    );
  }

  const leaderboard = data?.leaderboard ?? [];
  const top3 = leaderboard.slice(0, 3);

  return (
    <div className="w-full space-y-6 sm:space-y-8">
      {/* Competition timer */}
      <CompetitionStatus
        competitionStart={data?.competition_start ?? null}
        competitionEnd={data?.competition_end ?? null}
        blindStart={data?.blind_start ?? null}
        isBlind={data?.is_blind ?? false}
      />

      {/* Podium */}
      {top3.length > 0 && <Podium top3={top3} />}

      {/* Refresh bar */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {leaderboard.length} team{leaderboard.length !== 1 ? "s" : ""}
          {data?.is_blind && " • Scores frozen"}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => refetch()}
          disabled={isFetching}
          className="gap-1 text-xs"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      {/* Table */}
      <LeaderboardTable
        entries={leaderboard}
        isBlind={data?.is_blind ?? false}
      />
    </div>
  );
}
