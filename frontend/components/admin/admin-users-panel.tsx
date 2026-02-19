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
import { AdminTableSkeleton } from "@/components/admin/admin-table-skeleton";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";
import { Search, Users } from "lucide-react";

const ITEMS_PER_PAGE = 10;

interface UserWithTeam extends Profile {
  team_name?: string | null;
}

export function AdminUsersPanel() {
  const [users, setUsers] = useState<UserWithTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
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

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const from = (currentPage - 1) * ITEMS_PER_PAGE;
      const to = from + ITEMS_PER_PAGE - 1;

      let query = supabase
        .from("profiles")
        .select("*", { count: "exact", head: true });

      if (debouncedSearch) {
        query = query.ilike("email", `%${debouncedSearch}%`);
      }

      const { count } = await query;

      let dataQuery = supabase
        .from("profiles")
        .select(`
          *,
          teams:team_id (
            name
          )
        `)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (debouncedSearch) {
        dataQuery = dataQuery.ilike("email", `%${debouncedSearch}%`);
      }

      const { data, error } = await dataQuery;

      if (error) throw error;

      const usersWithTeamNames = (data || []).map((user: Profile & { teams?: { name: string } }) => ({
        ...user,
        team_name: user.teams?.name || null,
        teams: undefined,
      }));

      setUsers(usersWithTeamNames);
      setTotalCount(count || 0);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [currentPage, debouncedSearch, supabase]);

  useEffect(() => {
    fetchUsers();
  }, [currentPage, debouncedSearch, fetchUsers]);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  return (
    <Card className="flex flex-col h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Users
        </CardTitle>
        <CardDescription>
          Total: {totalCount} users
        </CardDescription>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {loading ? (
          <AdminTableSkeleton
            headers={["Email", "Role", "Team", "Joined"]}
            columns={[
              { width: "w-48" },
              { width: "w-16", rounded: true },
              { width: "w-32" },
              { width: "w-24" },
            ]}
          />
        ) : users.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No users found
          </div>
        ) : (
          <>
            <div className="border rounded-lg overflow-hidden flex-1 p-5">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[35%]">Email</TableHead>
                    <TableHead className="w-[15%]">Role</TableHead>
                    <TableHead className="w-[30%]">Team</TableHead>
                    <TableHead className="w-[20%]">Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">
                        {user.email}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={user.role === "admin" ? "default" : "secondary"}
                        >
                          {user.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {user.team_name ? (
                          <span className="font-medium">{user.team_name}</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            No team
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {new Date(user.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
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
