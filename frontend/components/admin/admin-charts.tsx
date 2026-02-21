"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import type { AdminAnalytics } from "@/lib/actions/admin";

interface Props {
  analytics: AdminAnalytics | null;
  loading: boolean;
}

const statusConfig: ChartConfig = {
  accepted: { label: "Accepted", color: "var(--chart-1)" },
  rejected: { label: "Rejected", color: "var(--chart-2)" },
  pending: { label: "Pending", color: "var(--chart-3)" },
  processing: { label: "Processing", color: "var(--chart-4)" },
};

const timelineConfig: ChartConfig = {
  total: { label: "Total", color: "var(--chart-1)" },
  accepted: { label: "Accepted", color: "var(--chart-2)" },
  rejected: { label: "Rejected", color: "var(--chart-3)" },
};

const activityConfig: ChartConfig = {
  submissions: { label: "Submissions", color: "var(--chart-1)" },
};

const scoreConfig: ChartConfig = {
  count: { label: "Teams", color: "var(--chart-4)" },
};

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

function ChartSkeleton() {
  return <Skeleton className="h-[250px] w-full rounded-md" />;
}

export function AdminCharts({ analytics, loading }: Props) {
  const statusPieData = analytics
    ? [
        { name: "Accepted", value: analytics.status_breakdown.accepted },
        { name: "Rejected", value: analytics.status_breakdown.rejected },
        { name: "Pending", value: analytics.status_breakdown.pending },
        { name: "Processing", value: analytics.status_breakdown.processing },
      ].filter((d) => d.value > 0)
    : [];

  const timelineData = (analytics?.submissions_timeline ?? []).map((d) => ({
    ...d,
    label: d.hour.slice(11) || d.hour,
  }));

  return (
    <div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
      {/* Status breakdown pie */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Submission Status</CardTitle>
          <CardDescription>Breakdown by final status</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <ChartSkeleton />
          ) : statusPieData.length === 0 ? (
            <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
              No submissions yet
            </div>
          ) : (
            <ChartContainer config={statusConfig} className="h-[250px] w-full">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent />} />
                <Pie
                  data={statusPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={3}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {statusPieData.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Submissions over time */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Submissions Over Time</CardTitle>
          <CardDescription>Hourly submission volume</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <ChartSkeleton />
          ) : timelineData.length === 0 ? (
            <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
              No data yet
            </div>
          ) : (
            <ChartContainer config={timelineConfig} className="h-[250px] w-full">
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line type="monotone" dataKey="total" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="accepted" stroke="var(--chart-2)" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="rejected" stroke="var(--chart-3)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Team activity bar chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Team Activity</CardTitle>
          <CardDescription>Submissions per team (top 15)</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <ChartSkeleton />
          ) : (analytics?.team_activity?.length ?? 0) === 0 ? (
            <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
              No data yet
            </div>
          ) : (
            <ChartContainer config={activityConfig} className="h-[250px] w-full">
              <BarChart data={analytics!.team_activity}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis
                  dataKey="team_name"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  angle={-35}
                  textAnchor="end"
                  height={60}
                  interval={0}
                />
                <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="submissions" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Score distribution */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Score Distribution</CardTitle>
          <CardDescription>Team best scores bucketed by range</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <ChartSkeleton />
          ) : (analytics?.score_distribution?.length ?? 0) === 0 ? (
            <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">
              No scores yet
            </div>
          ) : (
            <ChartContainer config={scoreConfig} className="h-[250px] w-full">
              <BarChart data={analytics!.score_distribution}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="range" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
