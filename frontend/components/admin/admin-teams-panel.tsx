"use client";

import { useState } from "react";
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
import { Search } from "lucide-react";
import type { AdminTeamEntry } from "@/lib/types";

interface AdminTeamsPanelProps {
  teams: AdminTeamEntry[];
}

export function AdminTeamsPanel({ teams }: AdminTeamsPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filtered = teams.filter((t) =>
    t.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle>Teams Leaderboard</CardTitle>
        <CardDescription>
          {teams.length} teams &middot; sorted by best score
        </CardDescription>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by team name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No teams found
          </div>
        ) : (
          <div className="border rounded-lg overflow-x-auto flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px] text-center">#</TableHead>
                  <TableHead>Team Name</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead className="hidden sm:table-cell">
                    Submissions
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    Members
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    GitHub Repo
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((team, idx) => (
                  <TableRow key={team.id}>
                    <TableCell className="text-center font-medium text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="font-medium">{team.name}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          team.best_score > 0 ? "default" : "secondary"
                        }
                      >
                        {team.best_score.toFixed(2)}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {team.submissions_count}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <Badge variant="secondary">{team.member_count}</Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {team.github_repo_link ? (
                        <a
                          href={team.github_repo_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline truncate max-w-[200px] inline-block"
                        >
                          {team.github_repo_link.replace(
                            /^https?:\/\/(www\.)?github\.com\//,
                            ""
                          )}
                        </a>
                      ) : (
                        <span className="text-muted-foreground text-sm">
                          &mdash;
                        </span>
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
