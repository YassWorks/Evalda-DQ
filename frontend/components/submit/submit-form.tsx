"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { submitSolution } from "@/lib/actions/submit";
import { useVerdictStream } from "@/hooks/use-verdict-stream";
import { createClient } from "@/lib/supabase/client";
import { FileUploadZone } from "./file-upload-zone";
import { VerdictProgress } from "./verdict-progress";
import { SubmitConfirmationDialog } from "./submit-confirmation-dialog";

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export function SubmitForm() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasScheduledClearRef = useRef(false);

  const { isStreaming, verdictData, error: streamError, connect, disconnect, pendingSession } = useVerdictStream();

  const submission = useMutation({
    mutationFn: async (selectedFile: File) => {
      const formData = new FormData();
      formData.append("file", selectedFile);
      return submitSolution(formData);
    },
    onSuccess: async (data) => {
      toast.success("Submission uploaded successfully");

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
  const isComplete = verdictData?.status === "completed";

  // Auto-clear file when evaluation is complete
  useEffect(() => {
    if (isComplete && !hasScheduledClearRef.current) {
      hasScheduledClearRef.current = true;
      const timer = setTimeout(() => {
        handleRemoveFile();
        hasScheduledClearRef.current = false;
      }, 500);
      return () => {
        clearTimeout(timer);
        hasScheduledClearRef.current = false;
      };
    }
  }, [isComplete]);

  // Auto-reconnect to pending session on mount
  useEffect(() => {
    if (!pendingSession) return;

    const reconnect = async () => {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      if (token) {
        connect(pendingSession.submissionId, token);
      }
    };

    reconnect();
  }, [pendingSession, connect]);

  return (
    <div className="w-full max-w-3xl space-y-6">
      {/* Header with title and buttons */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Submit Solution</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload your solution as a .zip file (max 50 MB)
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Button
            onClick={handleSubmit}
            disabled={!file || isProcessing}
            size="sm"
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
          <Button asChild variant="outline" size="sm">
            <Link href="/team">View all submissions</Link>
          </Button>
        </div>
      </div>

      {/* File upload zone */}
      <FileUploadZone
        file={file}
        isDragging={isDragging}
        isProcessing={isProcessing}
        fileInputRef={fileInputRef}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onInputChange={handleInputChange}
        onRemoveFile={handleRemoveFile}
        onZoneClick={() => !isProcessing && fileInputRef.current?.click()}
      />

      {/* Verdict progress */}
      {(isProcessing || verdictData) && (
        <VerdictProgress
          isPending={submission.isPending}
          isStreaming={isStreaming}
          verdictData={verdictData}
          progressValue={verdictData ? parseInt(verdictData.progress) || 0 : 0}
          streamError={streamError}
        />
      )}

      {/* Confirmation dialog */}
      <SubmitConfirmationDialog
        open={showConfirm}
        fileName={file?.name || null}
        onOpenChange={setShowConfirm}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
