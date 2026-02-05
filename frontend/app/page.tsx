import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";

import { Suspense } from "react";

export default function Home() {
  return (
    <main className="flex-1 w-full flex flex-col items-center min-h-screen">
      <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
        <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
          <div className="flex gap-5 items-center font-semibold">
            <span>DO-judge</span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeSwitcher />
            <Suspense>
              <AuthButton />
            </Suspense>
          </div>
        </div>
      </nav>

      <div className="flex-1 flex flex-col gap-20 max-w-5xl p-5 w-full items-center justify-center">
        <h1 className="text-4xl font-bold">Welcome to DO-judge</h1>
      </div>

      <footer className="w-full flex items-center justify-center border-t mx-auto text-center text-xs gap-8 py-8">
        <p>&copy; 2026 DO-judge</p>
      </footer>
    </main>
  );
}
