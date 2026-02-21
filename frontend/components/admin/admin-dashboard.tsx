"use client";

import { useState, useEffect, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminStatsCards } from "@/components/admin/admin-stats-cards";
import { AdminCharts } from "@/components/admin/admin-charts";
import { AdminLeaderboardPanel } from "@/components/admin/admin-leaderboard-panel";
import { AdminQueuePanel } from "@/components/admin/admin-queue-panel";
import { AdminFailuresPanel } from "@/components/admin/admin-failures-panel";
import { AdminUsersPanel } from "@/components/admin/admin-users-panel";
import { AdminTeamsPanel } from "@/components/admin/admin-teams-panel";
import {
  getAdminAnalytics,
  getQueueStatus,
  type AdminAnalytics,
  type QueueStatus,
} from "@/lib/actions/admin";

export function AdminDashboard() {
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [queue, setQueue] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [analyticsData, queueData] = await Promise.all([
        getAdminAnalytics(),
        getQueueStatus(),
      ]);
      setAnalytics(analyticsData);
      setQueue(queueData);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="flex flex-col gap-6">
      {/* Top-level stat cards */}
      <AdminStatsCards analytics={analytics} queue={queue} loading={loading} />

      {/* Charts */}
      <AdminCharts analytics={analytics} loading={loading} />

      {/* Tabbed detail panels */}
      <Tabs defaultValue="leaderboard" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 h-auto">
          <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
          <TabsTrigger value="queue">Queue</TabsTrigger>
          <TabsTrigger value="failures">Failures</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="teams">Teams</TabsTrigger>
        </TabsList>
        <TabsContent value="leaderboard" className="mt-4">
          <AdminLeaderboardPanel />
        </TabsContent>
        <TabsContent value="queue" className="mt-4">
          <AdminQueuePanel />
        </TabsContent>
        <TabsContent value="failures" className="mt-4">
          <AdminFailuresPanel />
        </TabsContent>
        <TabsContent value="users" className="mt-4">
          <AdminUsersPanel />
        </TabsContent>
        <TabsContent value="teams" className="mt-4">
          <AdminTeamsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
