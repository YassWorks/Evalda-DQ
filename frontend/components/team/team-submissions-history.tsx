"use client";

import { useQuery } from "@tanstack/react-query";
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
import { Skeleton } from "@/components/ui/skeleton";
import { History } from "lucide-react";
import { getTeamSubmissions } from "@/lib/actions/submit";
import type { SubmissionStatus } from "@/lib/types";

const STATUS_STYLES: Record<SubmissionStatus, string> = {
  pending: "bg-muted text-muted-foreground border-border",
  processing: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  accepted: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
};

const STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  accepted: "Accepted",
  rejected: "Rejected",
};

function fmt(value: number | null | undefined, decimals = 4): string {
  if (value == null) return "-";
  return value.toFixed(decimals);
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TeamSubmissionsHistory() {
  const { data: submissions, isPending, isError } = useQuery({
    queryKey: ["team-submissions"],
    queryFn: getTeamSubmissions,
  });

  const sorted = submissions
    ? [...submissions].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
    : [];

  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <History className="h-5 w-5" />
          Submissions History
        </CardTitle>
        <CardDescription>
          Track your team&apos;s submission progress
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="h-[120px] flex items-center justify-center text-sm text-destructive">
            Failed to load submissions.
          </div>
        ) : sorted.length === 0 ? (
          <div className="h-[120px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/50 text-muted-foreground font-medium">
            <History className="h-7 w-7 mb-2 opacity-20" />
            <p>No submissions recorded yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Score</TableHead>
                  <TableHead className="text-right">Accuracy</TableHead>
                  <TableHead className="text-right">Latency</TableHead>
                  <TableHead className="text-right">Size</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                      {fmtDate(sub.created_at)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={STATUS_STYLES[sub.status]}
                      >
                        {STATUS_LABELS[sub.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {fmt(sub.final_score)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {fmt(sub.accuracy)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {fmt(sub.latency)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {fmt(sub.size, 2)}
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
