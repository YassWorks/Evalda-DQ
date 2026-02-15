import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { TeamInfo } from "@/components/team/team-info";
import { NoTeamState } from "@/components/team/no-team-state";
import { TeamRedirectNotifier } from "@/components/team/team-redirect-notifier";

export default async function TeamPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/auth/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("team_id")
    .eq("id", user.id)
    .single();

  if (profile?.team_id) {
    const { data: team } = await supabase
      .from("teams")
      .select("*")
      .eq("id", profile.team_id)
      .single();

    const { data: members } = await supabase
      .from("profiles")
      .select("id, email, role, created_at")
      .eq("team_id", profile.team_id)
      .order("created_at", { ascending: true });

    return (
      <>
        <TeamRedirectNotifier />
        <TeamInfo team={team} members={members || []} currentUserId={user.id} />
      </>
    );
  }

  return (
    <>
      <TeamRedirectNotifier />
      <NoTeamState />
    </>
  );
}
