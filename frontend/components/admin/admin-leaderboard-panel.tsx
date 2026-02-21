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
import { Button } from "@/components/ui/button";
import { AdminTableSkeleton } from "@/components/admin/admin-table-skeleton";
import { getAdminLeaderboard, type AdminLeaderboardEntry } from "@/lib/actions/admin";
import { Trophy, Search, ExternalLink, RefreshCw } from "lucide-react";

export function AdminLeaderboardPanel() {
  const [entries, setEntries] = useState<AdminLeaderboardEntry[]>([]);
  const [filtered, setFiltered] = useState<AdminLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const data = await getAdminLeaderboard();
      setEntries(data);
      setFiltered(data);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFiltered(entries);
    } else {
      const q = searchQuery.toLowerCase();
      setFiltered(
        entries.filter((e) => e.team_name.toLowerCase().includes(q)),
      );
    }
  }, [searchQuery, entries]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5" />
              Leaderboard
            </CardTitle>
            <CardDescription>{entries.length} teams ranked</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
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
          <AdminTableSkeleton
            headers={["Rank", "Team", "Score", "Submissions", "GitHub"]}
            columns={[
              { width: "w-8" },
              { width: "w-32" },
              { width: "w-16" },
              { width: "w-12" },
              { width: "w-20" },
            ]}
            rows={10}
          />
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No teams found
          </div>
        ) : (
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px] text-center">#</TableHead>
                  <TableHead>Team</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="text-center">Subs</TableHead>
                  <TableHead>GitHub</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow key={entry.team_id}>
                    <TableCell className="text-center font-mono">
                      {entry.rank <= 3 ? (
                        <Badge
                          variant={entry.rank === 1 ? "default" : "secondary"}
                          className="text-xs"
                        >
                          {entry.rank}
                        </Badge>
                      ) : (
                        entry.rank
                      )}
                    </TableCell>
                    <TableCell className="font-medium">
                      {entry.team_name}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {entry.best_score.toFixed(4)}
                    </TableCell>
                    <TableCell className="text-center">
                      {entry.submissions_count}
                    </TableCell>
                    <TableCell>
                      {entry.github_repo_link ? (
                        <a
                          href={entry.github_repo_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm text-blue-500 hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span className="hidden sm:inline truncate max-w-[200px]">
                            {entry.github_repo_link.replace(/https?:\/\/(www\.)?github\.com\//, "")}
                          </span>
                          <span className="sm:hidden">Link</span>
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-sm">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
