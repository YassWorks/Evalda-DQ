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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataPagination } from "@/components/ui/data-pagination";
import { AdminTableSkeleton } from "@/components/admin/admin-table-skeleton";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { createClient } from "@/lib/supabase/client";
import type { Team, TeamMember } from "@/lib/types";
import { ChevronDown, ChevronRight, Search, Users } from "lucide-react";

const ITEMS_PER_PAGE = 10;

interface TeamWithMembers extends Team {
  members?: TeamMember[];
  membersLoaded?: boolean;
  memberCount?: number;
}

export function AdminTeamsPanel() {
  const [teams, setTeams] = useState<TeamWithMembers[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [expandedTeams, setExpandedTeams] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const supabase = createClient();

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1); // Reset to first page on search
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
        .order("created_at", { ascending: false })
        .range(from, to);

      if (debouncedSearch) {
        dataQuery = dataQuery.ilike("name", `%${debouncedSearch}%`);
      }

      const { data, error } = await dataQuery;

      if (error) throw error;

      // Fetch member counts for each team
      const teamsWithCounts = await Promise.all(
        (data || []).map(async (team) => {
          const { count: memberCount } = await supabase
            .from("profiles")
            .select("*", { count: "exact", head: true })
            .eq("team_id", team.id);

          return {
            ...team,
            membersLoaded: false,
            memberCount: memberCount || 0,
          };
        })
      );

      setTeams(teamsWithCounts);
      setTotalCount(count || 0);
    } catch (error) {
      console.error("Error fetching teams:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, supabase]);

  useEffect(() => {
    fetchTeams();
  }, [currentPage, debouncedSearch, fetchTeams]);

  const fetchTeamMembers = async (teamId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, role, created_at")
        .eq("team_id", teamId)
        .order("created_at", { ascending: true });

      if (error) throw error;

      setTeams((prev) =>
        prev.map((team) =>
          team.id === teamId
            ? { ...team, members: data || [], membersLoaded: true }
            : team
        )
      );
    } catch (error) {
      console.error("Error fetching team members:", error);
    }
  };

  const handleToggleTeam = (teamId: string) => {
    const newExpanded = new Set(expandedTeams);
    if (newExpanded.has(teamId)) {
      newExpanded.delete(teamId);
    } else {
      newExpanded.add(teamId);
      const team = teams.find((t) => t.id === teamId);
      if (team && !team.membersLoaded) {
        fetchTeamMembers(teamId);
      }
    }
    setExpandedTeams(newExpanded);
  };

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Teams
        </CardTitle>
        <CardDescription>Total: {totalCount} teams</CardDescription>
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
        {loading ? (
          <AdminTableSkeleton
            headers={["", "Team Name", "Join Code", "Score", "Submissions", "Members"]}
            columns={[
              { width: "w-8" },
              { width: "w-40" },
              { width: "w-20", rounded: true },
              { width: "w-16" },
              { width: "w-12" },
              { width: "w-8", rounded: true },
            ]}
          />
        ) : teams.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No teams found
          </div>
        ) : (
          <>
            <div className="border rounded-lg overflow-hidden flex-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]"></TableHead>
                    <TableHead>Team Name</TableHead>
                    <TableHead>Join Code</TableHead>
                    <TableHead>Score</TableHead>
                    <TableHead>Submissions</TableHead>
                    <TableHead>Members</TableHead>
                  </TableRow>
                </TableHeader>
                {teams.map((team) => {
                  const isExpanded = expandedTeams.has(team.id);
                  return (
                    <Collapsible
                      key={team.id}
                      open={isExpanded}
                      onOpenChange={() => handleToggleTeam(team.id)}
                      asChild
                    >
                      <tbody className="[&_tr:last-child]:border-0" data-slot="table-body">
                        <TableRow className="group">
                          <TableCell>
                            <CollapsibleTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </Button>
                            </CollapsibleTrigger>
                          </TableCell>
                          <TableCell className="font-medium">
                            {team.name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{team.join_code}</Badge>
                          </TableCell>
                          <TableCell>{team.best_score.toFixed(2)}</TableCell>
                          <TableCell>{team.submissions_count}</TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {team.memberCount}
                            </Badge>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={6} className="p-0 border-0">
                            <CollapsibleContent asChild>
                              <div className="bg-muted/20 p-4 border-t">
                                {!team.membersLoaded ? (
                                  <div className="space-y-2">
                                    <div className="bg-background rounded-md border overflow-hidden">
                                      <AdminTableSkeleton
                                        headers={["Email", "Role", "Joined"]}
                                        columns={[
                                          { width: "avatar" },
                                          { width: "w-16", rounded: true },
                                          { width: "w-24" },
                                        ]}
                                        rows={3}
                                      />
                                    </div>
                                  </div>
                                ) : team.members && team.members.length > 0 ? (
                                  <div className="space-y-2">
                                    <div className="text-sm font-medium text-muted-foreground mb-3">
                                      Team Members ({team.members.length})
                                    </div>
                                    <div className="bg-background rounded-md border overflow-hidden">
                                      <Table>
                                        <TableHeader>
                                          <TableRow>
                                            <TableHead>Email</TableHead>
                                            <TableHead>Role</TableHead>
                                            <TableHead>Joined</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {team.members.map((member) => (
                                            <TableRow key={member.id}>
                                              <TableCell className="font-medium">
                                                <div className="flex items-center gap-2">
                                                  <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center">
                                                    <span className="text-[10px] font-medium">
                                                      {member.email
                                                        .charAt(0)
                                                        .toUpperCase()}
                                                    </span>
                                                  </div>
                                                  {member.email}
                                                </div>
                                              </TableCell>
                                              <TableCell>
                                                <Badge
                                                  variant={
                                                    member.role === "admin"
                                                      ? "default"
                                                      : "secondary"
                                                  }
                                                  className="text-xs"
                                                >
                                                  {member.role}
                                                </Badge>
                                              </TableCell>
                                              <TableCell className="text-muted-foreground text-sm">
                                                {new Date(
                                                  member.created_at
                                                ).toLocaleDateString()}
                                              </TableCell>
                                            </TableRow>
                                          ))}
                                        </TableBody>
                                      </Table>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-sm text-muted-foreground text-center py-2">
                                    No members in this team
                                  </div>
                                )}
                              </div>
                            </CollapsibleContent>
                          </TableCell>
                        </TableRow>
                      </tbody>
                    </Collapsible>
                  );
                })}
              </Table>
            </div>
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
