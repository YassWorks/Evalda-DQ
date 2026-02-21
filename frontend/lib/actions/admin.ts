"use server";

import { createClient } from "@/lib/supabase/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

async function adminFetch<T>(path: string): Promise<T> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const response = await fetch(`${BACKEND_URL}${path}`, {
    headers: { Authorization: `Bearer ${session.access_token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Request failed" }));
    throw new Error(error.detail || `Request failed (${response.status})`);
  }

  return (await response.json()) as T;
}

// --- Types ---

export interface AdminLeaderboardEntry {
  rank: number;
  team_id: string;
  team_name: string;
  best_score: number;
  submissions_count: number;
  github_repo_link: string | null;
}

export interface QueueStatus {
  queued: number;
  active_streams: number;
}

export interface FailedSubmission {
  id: string;
  user_id: string;
  team_id: string | null;
  status: string;
  created_at: string;
  size: number;
  accuracy: number;
  latency: number;
  final_score: number;
  s3_key: string | null;
  user_email: string | null;
  team_name: string | null;
}

export interface PaginatedFailed {
  data: FailedSubmission[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminAnalytics {
  status_breakdown: {
    accepted: number;
    rejected: number;
    pending: number;
    processing: number;
    total: number;
  };
  team_activity: { team_name: string; submissions: number; best_score: number }[];
  submissions_timeline: { hour: string; accepted: number; rejected: number; total: number }[];
  score_distribution: { range: string; count: number }[];
  total_users: number;
  total_teams: number;
  total_submissions: number;
}

// --- Actions ---

export async function getAdminLeaderboard(): Promise<AdminLeaderboardEntry[]> {
  return adminFetch("/admin/leaderboard");
}

export async function getQueueStatus(): Promise<QueueStatus> {
  return adminFetch("/admin/queue");
}

export async function getFailedSubmissions(
  page: number = 1,
  pageSize: number = 20,
): Promise<PaginatedFailed> {
  return adminFetch(`/admin/submissions/failed?page=${page}&page_size=${pageSize}`);
}

export async function getAdminAnalytics(): Promise<AdminAnalytics> {
  return adminFetch("/admin/analytics");
}
