"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/lib/types";
import { Trophy, Medal, Award, EyeOff } from "lucide-react";

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  isBlind: boolean;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1)
    return (
      <Badge
        variant="outline"
        className="gap-1 bg-amber-400/10 text-amber-500 border-amber-400/30"
      >
        <Trophy className="w-3 h-3" />
        {rank}
      </Badge>
    );
  if (rank === 2)
    return (
      <Badge
        variant="outline"
        className="gap-1 bg-slate-300/10 text-slate-400 border-slate-300/30"
      >
        <Medal className="w-3 h-3" />
        {rank}
      </Badge>
    );
  if (rank === 3)
    return (
      <Badge
        variant="outline"
        className="gap-1 bg-orange-400/10 text-orange-500 border-orange-400/30"
      >
        <Award className="w-3 h-3" />
        {rank}
      </Badge>
    );
  return (
    <span className="text-sm text-muted-foreground font-medium tabular-nums">
      #{rank}
    </span>
  );
}

export function LeaderboardTable({
  entries,
  isBlind,
}: LeaderboardTableProps) {
  return (
    <div className="w-full rounded-lg border overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-16 sm:w-20">Rank</TableHead>
            <TableHead>Team</TableHead>
            <TableHead className="text-right w-28 sm:w-36">Score</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={3}
                className="text-center text-muted-foreground py-8"
              >
                No teams on the leaderboard yet.
              </TableCell>
            </TableRow>
          ) : (
            entries.map((entry) => {
              const isOwnTeam = entry.team_name !== null;
              return (
                <TableRow
                  key={entry.rank}
                  className={cn(
                    "transition-colors",
                    isOwnTeam &&
                      "bg-primary/5 border-l-2 border-l-primary hover:bg-primary/10"
                  )}
                >
                  <TableCell>
                    <RankBadge rank={entry.rank} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "truncate",
                          isOwnTeam
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground italic"
                        )}
                      >
                        {isOwnTeam ? entry.team_name : "Anonymous"}
                      </span>
                      {isOwnTeam && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">
                          You
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {isBlind ? (
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <EyeOff className="w-3.5 h-3.5" />
                        Hidden
                      </span>
                    ) : (
                      <span className="font-mono text-sm tabular-nums">
                        {entry.best_score.toFixed(4)}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}
