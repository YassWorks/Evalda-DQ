"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { SubmissionBucket } from "@/lib/types";

interface AdminSubmissionsChartProps {
  buckets: SubmissionBucket[];
}

const chartConfig = {
  accepted: {
    label: "Accepted",
    color: "hsl(174 70% 45%)",
  },
  rejected: {
    label: "Rejected",
    color: "hsl(0 84% 60%)",
  },
} satisfies ChartConfig;

export function AdminSubmissionsChart({ buckets }: AdminSubmissionsChartProps) {
  const data = buckets.map((b) => {
    const d = new Date(b.hour);
    return {
      hour: d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      total: b.total,
      accepted: b.accepted,
      rejected: b.rejected,
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-bold">Submissions Over Time</CardTitle>
        <CardDescription>Hourly submission volume</CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
            No submission data yet
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <BarChart
              data={data}
              margin={{ top: 5, right: 10, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="hour"
                tickLine={false}
                axisLine={false}
                fontSize={11}
                tickMargin={8}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={11}
                allowDecimals={false}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-muted-foreground capitalize">
                          {String(name)}
                        </span>
                        <span className="font-mono font-medium">{String(value)}</span>
                      </div>
                    )}
                  />
                }
              />
              <Bar
                dataKey="accepted"
                stackId="a"
                fill="var(--color-accepted)"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="rejected"
                stackId="a"
                fill="var(--color-rejected)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
