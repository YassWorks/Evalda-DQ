import { AppLayoutWrapper } from "@/components/layout/app-layout-wrapper";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

async function SubmitLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  // Check if user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  // Check if user is part of a team
  const { data: profile } = await supabase
    .from("profiles")
    .select("team_id")
    .eq("id", user.id)
    .single();

  if (!profile?.team_id) {
    redirect("/team");
  }

  return <AppLayoutWrapper>{children}</AppLayoutWrapper>;
}

export default function SubmitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <AppLayoutWrapper>
          <div />
        </AppLayoutWrapper>
      }
    >
      <SubmitLayoutContent>{children}</SubmitLayoutContent>
    </Suspense>
  );
}
