"use server";

import { createClient } from "@/lib/supabase/server";
import type {
  AdminAnalytics,
  SubmissionsOverTimeResponse,
  AdminTeamEntry,
} from "@/lib/types";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

async function getAdminHeaders(): Promise<Record<string, string>> {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  return { Authorization: `Bearer ${session.access_token}` };
}

export async function getAdminAnalytics(): Promise<AdminAnalytics> {
  const headers = await getAdminHeaders();

  const response = await fetch(`${BACKEND_URL}/admin/analytics`, {
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Failed to fetch analytics" }));
    throw new Error(error.detail || "Failed to fetch analytics");
  }

  return (await response.json()) as AdminAnalytics;
}

export async function getSubmissionsOverTime(): Promise<SubmissionsOverTimeResponse> {
  const headers = await getAdminHeaders();

  const response = await fetch(`${BACKEND_URL}/admin/submissions-over-time`, {
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Failed to fetch submissions over time" }));
    throw new Error(error.detail || "Failed to fetch submissions over time");
  }

  return (await response.json()) as SubmissionsOverTimeResponse;
}

export async function getAdminTeams(): Promise<AdminTeamEntry[]> {
  const headers = await getAdminHeaders();

  const response = await fetch(`${BACKEND_URL}/admin/teams`, {
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Failed to fetch teams" }));
    throw new Error(error.detail || "Failed to fetch teams");
  }

  return (await response.json()) as AdminTeamEntry[];
}
