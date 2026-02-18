"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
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
import { AlertTriangle, Shield, Activity } from "lucide-react";

interface TeamHistoryEntry {
  id: string;
  user_id: string;
  team_id: string | null;
  action: "create" | "join" | "leave" | "kick" | "disbanded";
  team_name: string;
  metadata: any;
  created_at: string;
}

interface AbuseStats {
  metric: string;
  value: number;
}

interface SuspiciousUser {
  user_id: string;
  user_email: string;
  action_count: number;
  actions: string[];
}

export function TeamSecurityMonitor() {
  const [stats, setStats] = useState<AbuseStats[]>([]);
  const [suspiciousUsers, setSuspiciousUsers] = useState<SuspiciousUser[]>([]);
  const [recentHistory, setRecentHistory] = useState<TeamHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSecurityData();
    // Refresh every 30 seconds
    const interval = setInterval(loadSecurityData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadSecurityData = async () => {
    const supabase = createClient();

    try {
      // Check if user is admin
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", (await supabase.auth.getUser()).data.user?.id)
        .single();

      if (profile?.role !== "admin") {
        setError("Admin access required");
        setLoading(false);
        return;
      }

      // Load abuse statistics
      const { data: statsData, error: statsError } = await supabase.rpc(
        "get_team_abuse_stats"
      );

      if (statsError) throw statsError;
      setStats(statsData || []);

      // Load suspicious activity
      const { data: suspiciousData, error: suspiciousError } = await supabase.rpc(
        "get_suspicious_team_activity"
      );

      if (suspiciousError) throw suspiciousError;
      setSuspiciousUsers(suspiciousData || []);

      // Load recent team history
      const { data: historyData, error: historyError } = await supabase
        .from("team_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (historyError) throw historyError;
      setRecentHistory(historyData || []);

      setLoading(false);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case "create":
        return "default";
      case "join":
        return "secondary";
      case "leave":
        return "outline";
      case "kick":
        return "destructive";
      case "disbanded":
        return "destructive";
      default:
        return "default";
    }
  };

  const getActionIcon = (action: string) => {
    switch (action) {
      case "kick":
      case "disbanded":
        return "⚠️";
      case "leave":
        return "👋";
      case "join":
        return "👤";
      case "create":
        return "🎯";
      default:
        return "•";
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleString();
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Loading security data...</CardTitle>
        </CardHeader>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-destructive">Error</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics Overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Card key={stat.metric}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium capitalize">
                {stat.metric.replace(/_/g, " ")}
              </CardTitle>
              <Shield className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Suspicious Users Alert */}
      {suspiciousUsers.length > 0 && (
        <Card className="border-destructive">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              <CardTitle>Suspicious Activity Detected</CardTitle>
            </div>
            <CardDescription>
              Users with unusual team activity patterns (3+ actions)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User Email</TableHead>
                  <TableHead>Action Count</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {suspiciousUsers.map((user) => (
                  <TableRow key={user.user_id}>
                    <TableCell className="font-mono text-sm">
                      {user.user_email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="destructive">{user.action_count}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {user.actions.map((action, idx) => (
                          <Badge
                            key={idx}
                            variant={getActionBadgeColor(action)}
                            className="text-xs"
                          >
                            {getActionIcon(action)} {action}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            <CardTitle>Recent Team Activity</CardTitle>
          </div>
          <CardDescription>Live audit trail of all team operations</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Team</TableHead>
                <TableHead>User ID</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentHistory.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-muted-foreground text-xs">
                    {formatTimestamp(entry.created_at)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={getActionBadgeColor(entry.action)}>
                      {getActionIcon(entry.action)} {entry.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-medium">
                    {entry.team_name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {entry.user_id.substring(0, 8)}...
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {entry.metadata?.kicked_by && (
                      <span>
                        Kicked by: {entry.metadata.kicked_by.substring(0, 8)}...
                      </span>
                    )}
                    {entry.metadata?.timestamp && (
                      <span className="ml-2">
                        {new Date(entry.metadata.timestamp).toLocaleTimeString()}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
