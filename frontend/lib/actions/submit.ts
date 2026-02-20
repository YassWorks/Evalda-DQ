"use server";

import { createClient } from "@/lib/supabase/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";
console.log("[DEBUG] BACKEND_URL resolved to:", BACKEND_URL);

export async function submitSolution(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const response = await fetch(`${BACKEND_URL}/submissions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Submission failed" }));
    throw new Error(error.detail || "Submission failed");
  }

  return (await response.json()) as { submission_id: string };
}

export async function getTeamSubmissions(page: number = 1, pageSize: number = 10) {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Not authenticated");
  }

  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const response = await fetch(`${BACKEND_URL}/submissions/team?${params}`, {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Failed to fetch submissions" }));
    throw new Error(error.detail || "Failed to fetch submissions");
  }

  return (await response.json()) as import("@/lib/types").PaginatedSubmissions;
}

export async function getSubmissionsRemaining() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    console.log("[DEBUG] No session/token found");
    throw new Error("Not authenticated");
  }

  const url = `${BACKEND_URL}/submissions/remaining`;
  console.log("[DEBUG] Fetching:", url);

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      cache: "no-store",
    });

    console.log("[DEBUG] Response status:", response.status, response.statusText);
    const body = await response.text();
    console.log("[DEBUG] Response body:", body.substring(0, 500));

    if (!response.ok) {
      throw new Error(body || "Failed to fetch remaining submissions");
    }

    return JSON.parse(body) as { remaining: number; max: number };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error("[DEBUG] Fetch error:", errorMsg);
    throw err;
  }
}
