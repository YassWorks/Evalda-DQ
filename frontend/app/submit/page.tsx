"use client";

import { useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  Upload,
  FileArchive,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
} from "lucide-react";

/* ── Types ────────────────────────────────────────────────── */

interface StreamEvent {
  step: string;
  status: "pending" | "running" | "done" | "error";
  message: string;
  progress: number;
}

type Phase = "idle" | "uploading" | "streaming" | "done" | "error";

const STEPS = [
  "upload",
  "download",
  "validate",
  "build",
  "run",
  "score",
  "report",
];

/* ── Component ────────────────────────────────────────────── */

export default function SubmitPage() {
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [submissionId, setSubmissionId] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  /* ── File selection ──────────────────────────────────── */

  const handleFile = useCallback((f: File) => {
    if (f.type !== "application/zip" && !f.name.endsWith(".zip")) {
      setErrorMsg("Only .zip files are accepted.");
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      setErrorMsg("File must be under 50 MB.");
      return;
    }
    setErrorMsg("");
    setFile(f);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    },
    [handleFile],
  );

  /* ── Submit ──────────────────────────────────────────── */

  const handleSubmit = async () => {
    if (!file) return;
    setPhase("uploading");
    setEvents([]);
    setProgress(0);
    setErrorMsg("");

    try {
      /* Get the Supabase session JWT */
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setErrorMsg("You must be logged in to submit.");
        setPhase("error");
        return;
      }

      /* POST the file to the API proxy */
      const form = new FormData();
      form.append("file", file);

      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({ detail: res.statusText }));
        setErrorMsg(body.detail || "Submission failed.");
        setPhase("error");
        return;
      }

      const { id } = await res.json();
      setSubmissionId(id);

      /* Open SSE stream */
      setPhase("streaming");
      const evtSource = new EventSource(
        `/api/stream/${id}?token=${session.access_token}`,
      );

      evtSource.addEventListener("progress", (e) => {
        const data: StreamEvent = JSON.parse(e.data);
        setEvents((prev) => [...prev, data]);
        setProgress(data.progress);
      });

      evtSource.addEventListener("complete", (e) => {
        const data: StreamEvent = JSON.parse(e.data);
        setEvents((prev) => [...prev, data]);
        setProgress(100);
        setPhase("done");
        evtSource.close();
      });

      evtSource.addEventListener("error", (e) => {
        if (e instanceof MessageEvent) {
          const data: StreamEvent = JSON.parse(e.data);
          setEvents((prev) => [...prev, data]);
          setErrorMsg(data.message);
        } else {
          setErrorMsg("Connection lost. Please check your submission status.");
        }
        setPhase("error");
        evtSource.close();
      });

      evtSource.onerror = () => {
        if (phase !== "done" && phase !== "error") {
          setPhase("error");
          setErrorMsg("Connection lost. Please check your submission status.");
          evtSource.close();
        }
      };
    } catch (err: any) {
      setErrorMsg(err?.message || "Unexpected error");
      setPhase("error");
    }
  };

  const reset = () => {
    setFile(null);
    setPhase("idle");
    setProgress(0);
    setEvents([]);
    setErrorMsg("");
    setSubmissionId("");
  };

  /* ── Render ──────────────────────────────────────────── */

  return (
    <div className="flex flex-col gap-8 w-full max-w-2xl mx-auto py-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submit Solution</h1>
        <p className="text-muted-foreground mt-1">
          Upload your{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono">
            .zip
          </code>{" "}
          file containing{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono">
            solution.py
          </code>{" "}
          and{" "}
          <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono">
            requirements.txt
          </code>
          .
        </p>
      </div>

      {/* ── Drop zone ──────────────────────────────────── */}
      {phase === "idle" && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`
              relative flex flex-col items-center justify-center gap-3
              rounded-xl border-2 border-dashed p-10 cursor-pointer
              transition-all duration-200
              ${
                dragOver
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
              }
            `}
          >
            {file ? (
              <>
                <FileArchive className="h-10 w-10 text-primary" />
                <p className="font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </>
            ) : (
              <>
                <Upload className="h-10 w-10 text-muted-foreground/50" />
                <p className="font-medium text-muted-foreground">
                  Drag & drop your <span className="text-foreground">.zip</span>{" "}
                  here
                </p>
                <p className="text-xs text-muted-foreground">
                  or click to browse · max 50 MB
                </p>
              </>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) =>
                e.target.files?.[0] && handleFile(e.target.files[0])
              }
            />
          </div>

          {file && (
            <div className="flex gap-3">
              <button
                onClick={handleSubmit}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground font-medium py-2.5 px-4 hover:bg-primary/90 transition-colors"
              >
                <Upload className="h-4 w-4" />
                Submit
              </button>
              <button
                onClick={reset}
                className="rounded-lg border border-border font-medium py-2.5 px-4 hover:bg-muted transition-colors"
              >
                Clear
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Progress ───────────────────────────────────── */}
      {(phase === "uploading" ||
        phase === "streaming" ||
        phase === "done" ||
        phase === "error") && (
        <div className="flex flex-col gap-5">
          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-mono font-medium">{progress}%</span>
            </div>
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  phase === "error"
                    ? "bg-destructive"
                    : phase === "done"
                      ? "bg-green-500"
                      : "bg-primary"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Step list */}
          <div className="rounded-xl border bg-card p-4 space-y-3">
            {phase === "uploading" && (
              <div className="flex items-center gap-3 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span>Uploading submission…</span>
              </div>
            )}
            {events.map((evt, i) => (
              <div key={i} className="flex items-start gap-3 text-sm">
                {evt.status === "done" && (
                  <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-500 shrink-0" />
                )}
                {evt.status === "running" && (
                  <Loader2 className="h-4 w-4 mt-0.5 animate-spin text-primary shrink-0" />
                )}
                {evt.status === "error" && (
                  <XCircle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                )}
                {evt.status === "pending" && (
                  <div className="h-4 w-4 mt-0.5 rounded-full border-2 border-muted-foreground/30 shrink-0" />
                )}
                <div className="flex flex-col">
                  <span className="font-medium capitalize">{evt.step}</span>
                  <span className="text-muted-foreground">{evt.message}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Error message */}
          {errorMsg && (
            <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive">
                  Submission Failed
                </p>
                <p className="text-muted-foreground mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* Done message */}
          {phase === "done" && (
            <div className="flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/5 p-4 text-sm">
              <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-green-600 dark:text-green-400">
                  Submission Accepted
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Your solution has been evaluated. Check the leaderboard for
                  results.
                </p>
              </div>
            </div>
          )}

          {/* Reset */}
          {(phase === "done" || phase === "error") && (
            <button
              onClick={reset}
              className="w-full rounded-lg border border-border font-medium py-2.5 px-4 hover:bg-muted transition-colors"
            >
              Submit Another Solution
            </button>
          )}
        </div>
      )}
    </div>
  );
}
