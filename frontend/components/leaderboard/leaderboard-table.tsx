"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DataPagination } from "@/components/ui/data-pagination";
import { LeaderboardTableSkeleton } from "@/components/leaderboard/leaderboard-table-skeleton";
import { createClient } from "@/lib/supabase/client";
import type { Team } from "@/lib/types";
import { Trophy } from "lucide-react";

const ITEMS_PER_PAGE = 10;

function getAnonymousName(teamId: string): string {
  let hash = 0;
  for (let i = 0; i < teamId.length; i++) {
    hash = ((hash << 5) - hash + teamId.charCodeAt(i)) | 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(6, "0").slice(0, 6);
  return `#${hex}`;
}

function getRankDisplay(rank: number) {
  switch (rank) {
    case 1:
      return (
        <span className="text-lg" title="1st Place">
          🥇
        </span>
      );
    case 2:
      return (
        <span className="text-lg" title="2nd Place">
          🥈
        </span>
      );
    case 3:
      return (
        <span className="text-lg" title="3rd Place">
          🥉
        </span>
      );
    default:
      return <span className="text-sm font-medium text-muted-foreground">{rank}</span>;
  }
}

export function LeaderboardTable({ currentTeamId }: { currentTeamId?: string | null }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const supabase = createClient();

  const fetchTeams = useCallback(async () => {
    setLoading(true);
    try {
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      const { count } = await supabase
        .from("teams")
        .select("*", { count: "exact", head: true });

      const { data, error } = await supabase
        .from("teams")
        .select("*")
        .order("best_score", { ascending: false })
        .order("submissions_count", { ascending: true })
        .range(from, to);

      if (error) throw error;

      setTeams(data || []);
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, supabase]);

  useEffect(() => {
    fetchTeams();
  }, [fetchTeams]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Trophy className="h-5 w-5" />
          Leaderboard
        </CardTitle>
        <CardDescription>
          Teams ranked by best score — {totalCount} team{totalCount !== 1 ? "s" : ""} competing
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LeaderboardTableSkeleton />
        ) : teams.length === 0 ? (
          <div className="h-[200px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/50 text-muted-foreground font-medium">
            <Trophy className="h-8 w-8 mb-2 opacity-20" />
            <p>No teams on the leaderboard yet</p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16 text-center">Rank</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">Best Score</TableHead>
                  <TableHead className="text-right">Submissions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teams.map((team, index) => {
                  const rank = (currentPage - 1) * ITEMS_PER_PAGE + index + 1;
                  const isCurrentTeam = team.id === currentTeamId;

                  return (
                    <TableRow
                      key={team.id}
                      className={isCurrentTeam ? "bg-primary/5" : undefined}
                    >
                      <TableCell className="text-center">
                        {getRankDisplay(rank)}
                      </TableCell>
                      <TableCell className="font-medium">
                        {getAnonymousName(team.id)}
                        {isCurrentTeam && (
                          <Badge variant="secondary" className="ml-2">
                            Your Team
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {team.best_score.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {team.submissions_count}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="mt-4">
              <DataPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
