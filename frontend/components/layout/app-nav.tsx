import { ThemeSwitcher } from "@/components/theme-switcher";
import { Logo } from "@/components/layout/logo";
import { MobileNavMenu } from "@/components/layout/mobile-nav-menu";
import { AuthLogoutButton } from "@/components/auth-button";
import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/faq", label: "FAQ" },
];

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
    <Button asChild size="sm" variant="outline">
      <Link href="/admin">Admin</Link>
    </Button>
  );
}

async function TeamButton() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  return (
    <Button asChild size="sm" variant="outline">
      <Link href="/team">Team</Link>
    </Button>
  );
}

async function SubmitNavLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  return (
    <Link
      href="/submit"
      className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors"
    >
      Submit
    </Link>
  );
}

async function MobileSubmitLink() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  return (
    <Link
      href="/submit"
      className="px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
    >
      Submit
    </Link>
  );
}

async function MobileAuthButtons() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  if (!user) {
    return (
      <div className="flex flex-col gap-1 pt-2 mt-1 border-t">
        <Button asChild size="sm" variant="outline" className="w-full justify-start">
          <Link href="/auth/login">Sign in</Link>
        </Button>
        <Button asChild size="sm" className="w-full justify-start bg-evalda-teal hover:bg-evalda-teal/90 text-evalda-navy">
          <Link href="/auth/sign-up">Sign up</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 pt-2 mt-1 border-t">
      <Suspense fallback={null}>
        <AdminButton />
      </Suspense>
      <Suspense>
        <TeamButton />
      </Suspense>
      <br />
      <br />
      <Suspense>
        <AuthLogoutButton />
      </Suspense>
    </div>
  );
}

async function DesktopAuthButtons() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  if (!user) {
    return (
      <>
        <Button asChild size="sm" variant="outline">
          <Link href="/auth/login">Sign in</Link>
        </Button>
        <Button asChild size="sm" className="bg-evalda-teal hover:bg-evalda-teal/90 text-evalda-navy">
          <Link href="/auth/sign-up">Sign up</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <Suspense fallback={null}>
        <AdminButton />
      </Suspense>
      <Suspense>
        <TeamButton />
      </Suspense>
      <Suspense>
        <AuthLogoutButton />
      </Suspense>
    </>
  );
}

export function AppNav({ showHomeLink = true }: { showHomeLink?: boolean }) {
  return (
    <header className="w-full border-b border-b-foreground/10 sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between h-14 px-5">
        {/* Left: Logo + desktop nav links */}
        <div className="flex items-center gap-5">
          {showHomeLink ? (
            <Link href="/" className="flex items-center shrink-0">
              <Logo />
            </Link>
          ) : (
            <Logo />
          )}
          <nav className="hidden md:flex items-center">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground rounded-md hover:bg-muted transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <Suspense>
              <SubmitNavLink />
            </Suspense>
          </nav>
        </div>

        {/* Right: Theme + Desktop auth + Mobile menu */}
        <div className="flex items-center gap-1.5">
          <ThemeSwitcher />

          <div className="hidden md:flex items-center gap-1.5">
            <Suspense>
              <DesktopAuthButtons />
            </Suspense>
          </div>

          <div className="md:hidden">
            <MobileNavMenu>
              <Suspense>
                <MobileSubmitLink />
              </Suspense>
              <Suspense>
                <MobileAuthButtons />
              </Suspense>
            </MobileNavMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
