import { AppNav } from "@/components/layout/app-nav";
import { AppFooter } from "@/components/layout/app-footer";

export default function Home() {
  return (
    <main className="flex-1 w-full flex flex-col items-center min-h-screen">
      <AppNav showHomeLink={false} />

      <div className="flex-1 flex flex-col gap-20 max-w-5xl p-5 w-full items-center justify-center">
        <h1 className="text-4xl font-bold">Welcome to DO-judge</h1>
      </div>

      <AppFooter />
    </main>
  );
}
