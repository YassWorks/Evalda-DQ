import { AppNav } from "@/components/layout/app-nav";
import { AppFooter } from "@/components/layout/app-footer";

export default function Home() {
  return (
    <main className="flex-1 w-full flex flex-col items-center min-h-screen page-content">
      <AppNav showHomeLink={false} />

      {/* ── Hero ── */}
      <section className="flex flex-col gap-8 max-w-5xl p-5 w-full items-center justify-center text-center flex-1">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass text-xs font-semibold tracking-widest uppercase text-cyan-300 border border-cyan-500/30">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          DataQuest Judging Platform
        </div>

        {/* Headline */}
        <h1 className="text-6xl sm:text-8xl font-extrabold tracking-tight leading-none hex-glow">
          <span className="text-white">Eval</span>
          <span className="text-cyan-400">da</span>
        </h1>

        {/* Subtitle */}
        <p className="text-lg sm:text-xl text-slate-300 max-w-2xl leading-relaxed">
          The competitive platform built for{" "}
          <span className="text-cyan-300 font-semibold">data scientists</span> and{" "}
          <span className="text-cyan-300 font-semibold">AI engineers</span>. Submit solutions to machine learning,
          deep learning, and data analysis challenges, scored automatically against real-world benchmarks.
        </p>

        {/* CTA buttons */}
        <div className="flex flex-wrap gap-4 justify-center mt-2">
          <a
            href="/auth/login"
            className="px-8 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 font-bold text-sm tracking-wide transition-all duration-200 shadow-lg shadow-cyan-500/30 hover:shadow-cyan-400/40 hover:-translate-y-0.5"
            style={{ color: "#05163a" }}
          >
            Sign In &amp; Compete
          </a>
          <a
            href="/auth/sign-up"
            className="px-8 py-3 rounded-xl glass hover:bg-white/10 text-cyan-300 font-semibold text-sm tracking-wide border border-cyan-500/30 transition-all duration-200 hover:-translate-y-0.5"
          >
            Create Account
          </a>
        </div>
      </section>

      <AppFooter />
    </main>
  );
}
