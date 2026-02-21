"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, Trophy, FileText, AlertTriangle, Loader2, ListTodo } from "lucide-react";
import type { AdminAnalytics, QueueStatus } from "@/lib/actions/admin";

interface Props {
  analytics: AdminAnalytics | null;
  queue: QueueStatus | null;
  loading: boolean;
}

export function AdminStatsCards({ analytics, queue, loading }: Props) {
  const cards = [
    {
      title: "Total Users",
      value: analytics?.total_users ?? 0,
      icon: Users,
      color: "text-blue-500",
    },
    {
      title: "Total Teams",
      value: analytics?.total_teams ?? 0,
      icon: Trophy,
      color: "text-amber-500",
    },
    {
      title: "Total Submissions",
      value: analytics?.total_submissions ?? 0,
      icon: FileText,
      color: "text-green-500",
    },
    {
      title: "Rejected",
      value: analytics?.status_breakdown.rejected ?? 0,
      icon: AlertTriangle,
      color: "text-red-500",
    },
    {
      title: "Jobs in Queue",
      value: queue?.queued ?? 0,
      icon: ListTodo,
      color: "text-purple-500",
    },
    {
      title: "Active Streams",
      value: queue?.active_streams ?? 0,
      icon: Loader2,
      color: "text-cyan-500",
    },
  ];

  return (
    <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <card.icon className={`h-4 w-4 ${card.color}`} />
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{card.value}</div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
