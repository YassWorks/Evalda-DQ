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
import { Input } from "@/components/ui/input";
import { DataPagination } from "@/components/ui/data-pagination";
import { LeaderboardTableSkeleton } from "@/components/leaderboard/leaderboard-table-skeleton";
import { createClient } from "@/lib/supabase/client";
import type { Team } from "@/lib/types";
import { Search, Trophy } from "lucide-react";

const ITEMS_PER_PAGE = 10;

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
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const supabase = createClient();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchTeams = useCallback(async () => {
    setLoading(true);
    try {
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      let countQuery = supabase
        .from("teams")
        .select("*", { count: "exact", head: true });

      if (debouncedSearch) {
        countQuery = countQuery.ilike("name", `%${debouncedSearch}%`);
      }

      const { count } = await countQuery;

      let dataQuery = supabase
        .from("teams")
        .select("*")
        .order("best_score", { ascending: false })
        .order("submissions_count", { ascending: true })
        .range(from, to);

      if (debouncedSearch) {
        dataQuery = dataQuery.ilike("name", `%${debouncedSearch}%`);
      }

      const { data, error } = await dataQuery;

      if (error) throw error;

      setTeams(data || []);
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, supabase]);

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
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search teams..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <LeaderboardTableSkeleton />
        ) : teams.length === 0 ? (
          <div className="h-[200px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/50 text-muted-foreground font-medium">
            <Trophy className="h-8 w-8 mb-2 opacity-20" />
            <p>{debouncedSearch ? "No teams match your search" : "No teams on the leaderboard yet"}</p>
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
                        {team.name}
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
