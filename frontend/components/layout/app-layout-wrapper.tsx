import { AppNav } from "@/components/layout/app-nav";
import { AppFooter } from "@/components/layout/app-footer";

export function AppLayoutWrapper({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex flex-col items-center page-content">
      <div className="flex-1 w-full flex flex-col gap-20 items-center">
        <AppNav />
        <div className="flex-1 flex flex-col gap-20 max-w-5xl p-5 w-full">
          {children}
        </div>
        <AppFooter />
      </div>
    </main>
  );
}
