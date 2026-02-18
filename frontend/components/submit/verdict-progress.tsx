"use client";

import { Loader2, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { VerdictUpdate } from "@/hooks/use-verdict-stream";

interface VerdictProgressProps {
  isPending: boolean;
  isStreaming: boolean;
  verdictData: VerdictUpdate | null;
  progressValue: number;
  streamError: string | null;
}

const METRICS: { key: keyof VerdictUpdate; label: string }[] = [
  { key: "size", label: "Size" },
  { key: "accuracy", label: "Accuracy" },
  { key: "latency", label: "Latency" },
  { key: "final_score", label: "Score" },
];

export function VerdictProgress({
  isPending,
  isStreaming,
  verdictData,
  progressValue,
  streamError,
}: VerdictProgressProps) {
  const isAccepted = verdictData?.status === "accepted";
  const isRejected = verdictData?.status === "rejected";

  if (isAccepted || isRejected) {
    return (
      <div
        className={cn(
          "rounded-lg border p-5 space-y-3",
          isAccepted
            ? "border-green-500/40 bg-green-500/5"
            : "border-destructive/40 bg-destructive/5",
        )}
      >
        <div className="flex items-center gap-2">
          {isAccepted ? (
            <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
          ) : (
            <XCircle className="h-5 w-5 text-destructive shrink-0" />
          )}
          <span
            className={cn(
              "text-base font-semibold",
              isAccepted
                ? "text-green-600 dark:text-green-400"
                : "text-destructive",
            )}
          >
            {isAccepted ? "Accepted" : "Rejected"}
          </span>
        </div>

        <p className="text-sm text-muted-foreground">{verdictData?.message}</p>

        {isAccepted && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            {METRICS.map(({ key, label }) => {
              const value = verdictData?.[key];
              if (!value) return null;
              return (
                <div
                  key={key}
                  className="rounded-md border border-green-500/20 bg-green-500/5 px-3 py-2"
                >
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-sm font-medium">{value}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : isStreaming ? (
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
        ) : streamError ? (
          <AlertCircle className="h-4 w-4 text-destructive" />
        ) : null}

        <span className="text-sm font-medium">
          {isPending
            ? "Uploading submission..."
            : streamError
              ? streamError
              : verdictData?.message || "Waiting for updates..."}
        </span>
      </div>

      {!streamError && (
        <Progress
          value={isPending ? undefined : progressValue}
          className="h-2"
        />
      )}
    </div>
  );
}
