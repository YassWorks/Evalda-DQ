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
import { AdminTableSkeleton } from "@/components/admin/admin-table-skeleton";
import {
  getFailedSubmissions,
  type FailedSubmission,
} from "@/lib/actions/admin";
import { AlertTriangle } from "lucide-react";

const PAGE_SIZE = 10;

export function AdminFailuresPanel() {
  const [submissions, setSubmissions] = useState<FailedSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getFailedSubmissions(currentPage, PAGE_SIZE);
      setSubmissions(data.data);
      setTotalCount(data.total);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-red-500" />
          Failed Submissions
        </CardTitle>
        <CardDescription>
          {totalCount} rejected submission{totalCount !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <AdminTableSkeleton
            headers={["Time", "User", "Team", "Submission ID"]}
            columns={[
              { width: "w-24" },
              { width: "w-40" },
              { width: "w-28" },
              { width: "w-48" },
            ]}
            rows={5}
          />
        ) : submissions.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No failed submissions 🎉
          </div>
        ) : (
          <>
            <div className="border rounded-lg overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Team</TableHead>
                    <TableHead className="hidden sm:table-cell">Submission ID</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {submissions.map((sub) => (
                    <TableRow key={sub.id}>
                      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                        {new Date(sub.created_at).toLocaleString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </TableCell>
                      <TableCell className="font-medium text-sm">
                        {sub.user_email || (
                          <span className="text-muted-foreground">Unknown</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {sub.team_name ? (
                          <Badge variant="outline" className="text-xs">
                            {sub.team_name}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell font-mono text-xs text-muted-foreground">
                        {sub.id.slice(0, 8)}…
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
