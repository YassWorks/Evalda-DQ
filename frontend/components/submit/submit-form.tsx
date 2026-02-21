"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, HelpCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getSubmissionsRemaining } from "@/lib/actions/submit";
import { submitSolutionDirect } from "@/lib/api/submit-upload";
import { useVerdictStream } from "@/hooks/use-verdict-stream";
import { createClient } from "@/lib/supabase/client";
import { FileUploadZone } from "./file-upload-zone";
import { VerdictProgress } from "./verdict-progress";
import { SubmitConfirmationDialog } from "./submit-confirmation-dialog";
import { AttemptsRemaining } from "./attempts-remaining";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export function SubmitForm() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasScheduledClearRef = useRef(false);

  const queryClient = useQueryClient();

  const {
    isStreaming,
    verdictData,
    error: streamError,
    connect,
    disconnect,
    pendingSubmissionId,
  } = useVerdictStream();

  const { data: attemptsData } = useQuery({
    queryKey: ["submissions-remaining"],
    queryFn: getSubmissionsRemaining,
  });

  const submission = useMutation({
    mutationFn: async (selectedFile: File) => {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Not authenticated");
      return submitSolutionDirect(selectedFile, token);
    },
    onSuccess: async (data) => {
      toast.success("Submission uploaded successfully");
      queryClient.invalidateQueries({ queryKey: ["submissions-remaining"] });

      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (token) {
        connect(data.submission_id, token);
      }
    },
    onError: (error: Error) => {
      toast.error("Submission failed", {
        description: error.message,
      });
    },
  });

  const validateFile = useCallback((f: File): boolean => {
    if (!f.name.endsWith(".zip")) {
      toast.error("Invalid file type", {
        description: "Only .zip files are accepted.",
      });
      return false;
    }

    if (f.size > MAX_FILE_SIZE) {
      toast.error("File too large", {
        description: "Maximum file size is 50 MB.",
      });
      return false;
    }

    return true;
  }, []);

  const handleFileSelect = useCallback(
    (f: File) => {
      if (validateFile(f)) {
        setFile(f);
      }
    },
    [validateFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile) {
        handleFileSelect(droppedFile);
      }
    },
    [handleFileSelect],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = e.target.files?.[0];
      if (selected) {
        handleFileSelect(selected);
      }
    },
    [handleFileSelect],
  );

  const handleSubmit = () => {
    if (!file) return;
    setShowConfirm(true);
  };

  const handleConfirm = () => {
    setShowConfirm(false);
    if (file) {
      submission.mutate(file);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    disconnect();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const isProcessing = submission.isPending || isStreaming;
  const isComplete = verdictData?.status === "accepted";

  useEffect(() => {
    if (isComplete && !hasScheduledClearRef.current) {
      hasScheduledClearRef.current = true;
      const timer = setTimeout(() => {
        setFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        hasScheduledClearRef.current = false;
      }, 500);
      return () => {
        clearTimeout(timer);
        hasScheduledClearRef.current = false;
      };
    }
  }, [isComplete]);

  useEffect(() => {
    if (!pendingSubmissionId) return;

    const reconnect = async () => {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (token) {
        connect(pendingSubmissionId, token);
      }
    };

    reconnect();
  }, [pendingSubmissionId, connect]);

  return (
    <div className="w-full max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Submit Solution</h1>
          <div className="flex items-center gap-1.5 mt-1">
            <p className="text-xs text-muted-foreground">
              Upload your solution as a .zip file (max 50 MB)
            </p>
            <Tooltip>
              <TooltipTrigger asChild>
                <HelpCircle className="h-3.5 w-4 text-muted-foreground/60 cursor-help shrink-0" />
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-[220px]">
                <p>
                  Each team is allowed a limited number of submission attempts.
                  <br />
                  <br />
                  Failed submissions will not count against your limit, but
                  once used up, no further submissions can be made.
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
          {attemptsData && (
            <AttemptsRemaining
              remaining={attemptsData.remaining}
              max={attemptsData.max}
            />
          )}
        </div>
        <div className="flex sm:flex-col gap-2 shrink-0">
          <Button
            onClick={handleSubmit}
            disabled={!file || isProcessing || (attemptsData?.remaining ?? 1) === 0}
            size="sm"
            className="flex-1 sm:flex-none"
          >
            {submission.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : isStreaming ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Submit"
            )}
          </Button>
          <Button asChild variant="outline" size="sm" className="flex-1 sm:flex-none">
            <Link href="/team">View all submissions</Link>
          </Button>
        </div>
      </div>

      <FileUploadZone
        file={file}
        isDragging={isDragging}
        isProcessing={isProcessing}
        disabled={(attemptsData?.remaining ?? 1) === 0}
        fileInputRef={fileInputRef}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onInputChange={handleInputChange}
        onRemoveFile={handleRemoveFile}
        onZoneClick={() => !isProcessing && fileInputRef.current?.click()}
      />

      {(isProcessing || verdictData) && (
        <VerdictProgress
          isPending={submission.isPending}
          isStreaming={isStreaming}
          verdictData={verdictData}
          progressValue={verdictData ? parseInt(verdictData.progress) || 0 : 0}
          streamError={streamError}
        />
      )}

      <SubmitConfirmationDialog
        open={showConfirm}
        fileName={file?.name || null}
        onOpenChange={setShowConfirm}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
