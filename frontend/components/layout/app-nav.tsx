import {
  AuthButton,
  TeamDashboardButton,
  AuthLogoutButton,
} from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

async function AdminButton() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") return null;

  return (
    <Button asChild size="sm" variant={"outline"}>
      <Link href="/admin">Admin Dashboard</Link>
    </Button>
  );
}

async function AuthenticatedButtons() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  if (!user) {
    return <AuthButton />;
  }

  return (
    <>
      <ThemeSwitcher />
      <Suspense fallback={null}>
        <AdminButton />
      </Suspense>
      <Suspense>
        <TeamDashboardButton />
      </Suspense>
      <Suspense>
        <AuthLogoutButton />
      </Suspense>
    </>
  );
}

async function SubmitButton() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  return (
    <Link href="/submit" className="hover:underline">
      Submit
    </Link>
  );
}

export function AppNav({ showHomeLink = true }: { showHomeLink?: boolean }) {
  return (
    <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
      <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
        <div className="flex gap-5 items-center font-semibold">
          {showHomeLink ? (
            <Link href={"/"}>DO-judge</Link>
          ) : (
            <span>DO-judge</span>
          )}
        </div>
        <div className="flex items-center">
          <Suspense fallback={null}>
            <SubmitButton />
          </Suspense>
        </div>
        <div className="flex items-center gap-4">
          <Suspense>
            <AuthenticatedButtons />
          </Suspense>
        </div>
      </div>
    </nav>
  );
}
