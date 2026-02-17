"use client";

import { Loader2, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import type { VerdictUpdate } from "@/hooks/use-verdict-stream";

interface VerdictProgressProps {
  isPending: boolean;
  isStreaming: boolean;
  verdictData: VerdictUpdate | null;
  progressValue: number;
  streamError: string | null;
}

export function VerdictProgress({
  isPending,
  isStreaming,
  verdictData,
  progressValue,
  streamError,
}: VerdictProgressProps) {
  const isComplete = verdictData?.status === "completed";
  const isFailed =
    verdictData?.status === "failed" || verdictData?.status === "error";

  return (
    <div className="space-y-3 rounded-lg border p-4">
      {/* Status icon and message */}
      <div className="flex items-center gap-2">
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        ) : isComplete ? (
          <CheckCircle2 className="h-4 w-4 text-green-500" />
        ) : isFailed ? (
          <XCircle className="h-4 w-4 text-destructive" />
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

      {/* Progress bar */}
      {!streamError && (
        <Progress value={isPending ? undefined : progressValue} className="h-2" />
      )}

      {/* Verdict badge */}
      {isComplete && verdictData?.verdict && (
        <p className="text-sm text-green-600 dark:text-green-400 font-semibold">
          Verdict: {verdictData.verdict}
        </p>
      )}
    </div>
  );
}
