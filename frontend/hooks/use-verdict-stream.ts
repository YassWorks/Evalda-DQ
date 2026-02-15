"use client";

import { useCallback, useRef, useState, useEffect } from "react";

export interface VerdictUpdate {
  status: "started" | "processing" | "completed" | "failed" | "error";
  message: string;
  progress: string;
  verdict?: string;
}

interface VerdictStreamState {
  isStreaming: boolean;
  verdictData: VerdictUpdate | null;
  error: string | null;
}

const TERMINAL_STATUSES = new Set(["completed", "failed", "error"]);
const WS_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_WS_URL || "ws://localhost:8000";
const SESSION_KEY = "verdict_stream_session";

interface SessionData {
  submissionId: string;
  lastMessageId: string;
  timestamp: number;
}

export function useVerdictStream() {
  const [state, setState] = useState<VerdictStreamState>({
    isStreaming: false,
    verdictData: null,
    error: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const currentSubmissionRef = useRef<string | null>(null);
  const lastMessageIdRef = useRef<string>("0-0");
  const [pendingSession, setPendingSession] = useState<SessionData | null>(null);

  // Check for pending session on mount
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) {
      try {
        const session: SessionData = JSON.parse(stored);
        // Only restore if less than 5 minutes old
        if (Date.now() - session.timestamp < 5 * 60 * 1000) {
          lastMessageIdRef.current = session.lastMessageId;
          setPendingSession(session);
        } else {
          localStorage.removeItem(SESSION_KEY);
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  const connect = useCallback((submissionId: string, accessToken: string) => {
    // Clean up any existing connection
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    currentSubmissionRef.current = submissionId;
    setState({ isStreaming: true, verdictData: null, error: null });

    // Check for session recovery
    const stored = localStorage.getItem(SESSION_KEY);
    let resumeFromId = "0-0";
    if (stored) {
      try {
        const session: SessionData = JSON.parse(stored);
        if (session.submissionId === submissionId && Date.now() - session.timestamp < 5 * 60 * 1000) {
          resumeFromId = session.lastMessageId;
          lastMessageIdRef.current = resumeFromId;
        }
      } catch {
        // Ignore errors
      }
    }

    const url = `${WS_BASE_URL}/verdict/stream/${submissionId}?token=${encodeURIComponent(accessToken)}&last_id=${encodeURIComponent(resumeFromId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        // Ignore heartbeat messages
        if (message.type === "heartbeat") return;

        const data = message.data as VerdictUpdate;
        const messageId = message.id as string;

        // Store message ID for session recovery
        if (messageId && currentSubmissionRef.current) {
          lastMessageIdRef.current = messageId;
          const sessionData: SessionData = {
            submissionId: currentSubmissionRef.current,
            lastMessageId: messageId,
            timestamp: Date.now(),
          };
          localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
        }

        setState((prev) => ({
          ...prev,
          verdictData: data,
        }));

        // Close connection on terminal status
        if (TERMINAL_STATUSES.has(data.status)) {
          setState((prev) => ({ ...prev, isStreaming: false }));
          ws.close();
          wsRef.current = null;
          // Clear session on completion
          localStorage.removeItem(SESSION_KEY);
        }
      } catch {
        // Ignore malformed messages
      }
    };

    ws.onerror = () => {
      setState((prev) => ({
        ...prev,
        isStreaming: false,
        error: "Connection to verdict stream failed",
      }));
      wsRef.current = null;
    };

    ws.onclose = () => {
      setState((prev) => ({ ...prev, isStreaming: false }));
      wsRef.current = null;
    };
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setState((prev) => ({ ...prev, isStreaming: false }));
    // Clear session on manual disconnect
    localStorage.removeItem(SESSION_KEY);
  }, []);

  return {
    ...state,
    connect,
    disconnect,
    pendingSession,
  };
}
