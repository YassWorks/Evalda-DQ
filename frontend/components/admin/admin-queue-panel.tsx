"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getQueueStatus, type QueueStatus } from "@/lib/actions/admin";
import { Activity, RefreshCw } from "lucide-react";

export function AdminQueuePanel() {
  const [queue, setQueue] = useState<QueueStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchQueue = useCallback(async () => {
    try {
      const data = await getQueueStatus();
      setQueue(data);
    } catch {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 10_000); // poll every 10s
    return () => clearInterval(interval);
  }, [fetchQueue]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchQueue();
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4" />
              Job Queue
            </CardTitle>
            <CardDescription>Live queue status (auto-refreshes)</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex gap-6">
            <Skeleton className="h-12 w-32" />
            <Skeleton className="h-12 w-32" />
          </div>
        ) : queue ? (
          <div className="flex gap-6 flex-wrap">
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Queued jobs:</span>
              <Badge
                variant={queue.queued > 5 ? "destructive" : queue.queued > 0 ? "default" : "secondary"}
                className="text-lg px-3 py-1"
              >
                {queue.queued}
              </Badge>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">Active streams:</span>
              <Badge variant="secondary" className="text-lg px-3 py-1">
                {queue.active_streams}
              </Badge>
            </div>
          </div>
        ) : (
          <div className="text-muted-foreground text-sm">Could not load queue status</div>
        )}
      </CardContent>
    </Card>
  );
}
