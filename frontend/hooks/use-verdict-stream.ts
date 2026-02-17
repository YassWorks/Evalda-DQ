"use client";

import { useCallback, useRef, useState, useEffect } from "react";

export interface VerdictUpdate {
  status: "processing" | "accepted" | "rejected";
  message: string;
  progress: string;
  verdict?: string;
  size?: string;
  accuracy?: string;
  latency?: string;
  final_score?: string;
}

interface VerdictStreamState {
  isStreaming: boolean;
  verdictData: VerdictUpdate | null;
  error: string | null;
  pendingSubmissionId: string | null;
}

const TERMINAL_STATUSES = new Set(["accepted", "rejected"]);
const WS_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_WS_URL || "ws://localhost:8000";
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
    pendingSubmissionId: null,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const currentSubmissionRef = useRef<string | null>(null);
  const lastMessageIdRef = useRef<string>("0-0");
  // Prevent onclose from overriding a terminal update handled in onmessage.
  const isTerminalRef = useRef<boolean>(false);

  // Restore recent pending session on mount.
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) return;
    try {
      const session: SessionData = JSON.parse(stored);
      if (Date.now() - session.timestamp < 5 * 60 * 1000) {
        setState((prev) => ({
          ...prev,
          pendingSubmissionId: session.submissionId,
        }));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }
  }, []);

  // Close socket on unmount but keep localStorage so session can be resumed.
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const connect = useCallback((submissionId: string, accessToken: string) => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // Read resume cursor from localStorage (persists across remounts).
    let resumeFromId = "0-0";
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) {
      try {
        const session: SessionData = JSON.parse(stored);
        if (
          session.submissionId === submissionId &&
          Date.now() - session.timestamp < 5 * 60 * 1000
        ) {
          resumeFromId = session.lastMessageId;
        }
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
    lastMessageIdRef.current = resumeFromId;

    currentSubmissionRef.current = submissionId;
    isTerminalRef.current = false;

    setState({
      isStreaming: true,
      verdictData: null,
      error: null,
      pendingSubmissionId: null,
    });

    const url = `${WS_BASE_URL}/verdict/stream/${submissionId}?token=${encodeURIComponent(accessToken)}&last_id=${encodeURIComponent(resumeFromId)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "heartbeat") return;

        const data = message.data as VerdictUpdate;
        const messageId = message.id as string;
        const isTerminal = TERMINAL_STATUSES.has(data.status);

        // Update lastMessageId; persist to localStorage only for non-terminal updates.
        if (messageId) {
          lastMessageIdRef.current = messageId;
          if (!isTerminal && currentSubmissionRef.current) {
            const sessionData: SessionData = {
              submissionId: currentSubmissionRef.current,
              lastMessageId: messageId,
              timestamp: Date.now(),
            };
            localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
          }
        }

        if (isTerminal) {
          isTerminalRef.current = true;
          localStorage.removeItem(SESSION_KEY);
          ws.close();
          wsRef.current = null;
          setState((prev) => ({
            ...prev,
            isStreaming: false,
            verdictData: data,
          }));
        } else {
          setState((prev) => ({ ...prev, verdictData: data }));
        }
      } catch {
        // Ignore malformed messages.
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
      // If terminal wasn't handled, mark streaming stopped.
      if (!isTerminalRef.current) {
        setState((prev) => ({ ...prev, isStreaming: false }));
      }
      wsRef.current = null;
    };
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    currentSubmissionRef.current = null;
    lastMessageIdRef.current = "0-0";
    isTerminalRef.current = false;
    localStorage.removeItem(SESSION_KEY);
    setState({
      isStreaming: false,
      verdictData: null,
      error: null,
      pendingSubmissionId: null,
    });
  }, []);

  return {
    isStreaming: state.isStreaming,
    verdictData: state.verdictData,
    error: state.error,
    pendingSubmissionId: state.pendingSubmissionId,
    connect,
    disconnect,
  };
}
