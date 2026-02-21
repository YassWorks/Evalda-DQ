"use client";

import { Card, CardContent } from "@/components/ui/card";
import type { AdminAnalytics } from "@/lib/types";

interface AdminAnalyticsCardsProps {
  analytics: AdminAnalytics;
}

export function AdminAnalyticsCards({ analytics }: AdminAnalyticsCardsProps) {
  const items = [
    { label: "Total Users", value: analytics.total_users },
    { label: "Total Teams", value: analytics.total_teams },
    {
      label: "Submissions",
      value: `${analytics.total_submissions}`,
      sub: `${analytics.accepted_submissions} accepted / ${analytics.rejected_submissions} rejected`,
    },
    { label: "Jobs in Queue", value: analytics.jobs_in_queue },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {items.map((item) => (
        <Card key={item.label} className="py-3 px-4">
          <CardContent className="p-0">
            <p className="text-xs text-muted-foreground font-medium">
              {item.label}
            </p>
            <p className="text-2xl font-bold tracking-tight mt-0.5">
              {item.value}
            </p>
            {item.sub && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {item.sub}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
