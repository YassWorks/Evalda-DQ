import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AdminUsersPanel } from "@/components/admin/admin-users-panel";
import { AdminTeamsPanel } from "@/components/admin/admin-teams-panel";
import { AdminAnalyticsCards } from "@/components/admin/admin-analytics";
import { AdminSubmissionsChart } from "@/components/admin/admin-submissions-chart";
import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";
import {
  getAdminAnalytics,
  getSubmissionsOverTime,
  getAdminTeams,
} from "@/lib/actions/admin";
import { Suspense } from "react";

async function AdminContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return redirect("/");
  }

  // Fetch all admin data in parallel from the backend
  const [analytics, submissionsOverTime, teams] = await Promise.all([
    getAdminAnalytics(),
    getSubmissionsOverTime(),
    getAdminTeams(),
  ]);

  return (
    <div className="flex-1 w-full flex flex-col gap-6 py-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Platform overview and management
        </p>
      </div>

      <AdminAnalyticsCards analytics={analytics} />

      <AdminSubmissionsChart buckets={submissionsOverTime.buckets} />

      <div className="flex flex-col gap-6">
        <AdminUsersPanel />
        <AdminTeamsPanel teams={teams} />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
