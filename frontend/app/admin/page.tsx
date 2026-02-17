import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AdminUsersPanel } from "@/components/admin/admin-users-panel";
import { AdminTeamsPanel } from "@/components/admin/admin-teams-panel";
import { TeamSecurityMonitor } from "@/components/admin/team-security-monitor";
import { AdminPageSkeleton } from "@/components/admin/admin-page-skeleton";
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

  return (
    <div className="flex-1 w-full flex flex-col gap-8 py-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Manage users, teams, and monitor security across the platform
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <TeamSecurityMonitor />
        <AdminUsersPanel />
        <AdminTeamsPanel />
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
