import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CreateTeamDialog } from "@/components/team/create-team-dialog";
import { JoinTeamDialog } from "@/components/team/join-team-dialog";
import { TeamInfo } from "@/components/team/team-info";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
      .select("id, email, created_at")
      .eq("team_id", profile.team_id)
      .order("created_at", { ascending: true });

    return <TeamInfo team={team} members={members || []} currentUserId={user.id} />;
  }

  return (
    <div className="flex flex-col items-center justify-center gap-8 py-12">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Team Dashboard</h1>
        <p className="text-muted-foreground">
          You're not part of a team yet. Create a new team or join an existing one.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 w-full max-w-3xl items-stretch">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Create a Team</CardTitle>
            <CardDescription>
              Start a new team and invite others to join using a unique join code
            </CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <CreateTeamDialog />
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Join a Team</CardTitle>
            <CardDescription>
              Use a join code to become part of an existing team
            </CardDescription>
          </CardHeader>
          <CardContent className="mt-auto">
            <JoinTeamDialog />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
