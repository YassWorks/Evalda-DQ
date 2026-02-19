import { AppNav } from "@/components/layout/app-nav";

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex flex-col">
      <AppNav />
      {children}
    </main>
  );
}
