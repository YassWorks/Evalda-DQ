import { Code2, Globe } from "lucide-react";

export function PhaseTimeline() {
  return (
    <section className="w-full border-y bg-muted/20">
      <div className="max-w-5xl mx-auto px-5 py-16 sm:py-20">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Two phases, one goal
          </h2>
          <p className="text-muted-foreground mt-2 text-sm sm:text-base">
            From raw data to a deployed application in 10 hours.
          </p>
        </div>

        <div className="relative grid md:grid-cols-2 gap-6 md:gap-8">
          {/* Connector line (desktop) */}
          <div className="hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-px border-t-2 border-dashed border-evalda-teal/30" />

          {/* Phase 1 */}
          <div className="relative rounded-xl border bg-card p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-evalda-teal/10 text-evalda-teal font-bold text-sm border border-evalda-teal/20">
                1
              </div>
              <div>
                <h3 className="font-semibold">Build Your Model</h3>
                <span className="text-xs text-muted-foreground">7 hours</span>
              </div>
            </div>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <Code2 className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Train on the provided dataset with any Python ML framework
              </li>
              <li className="flex gap-2">
                <Code2 className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Implement <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">preprocess</code>,{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">load_model</code>,{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">predict</code>
              </li>
              <li className="flex gap-2">
                <Code2 className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Zip &amp; submit — get scored in real time
              </li>
            </ul>
          </div>

          {/* Phase 2 */}
          <div className="relative rounded-xl border bg-card p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-evalda-teal/10 text-evalda-teal font-bold text-sm border border-evalda-teal/20">
                2
              </div>
              <div>
                <h3 className="font-semibold">Build Your App</h3>
                <span className="text-xs text-muted-foreground">3 hours</span>
              </div>
            </div>
            <ul className="space-y-2.5 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <Globe className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Wrap your model in an inference API
              </li>
              <li className="flex gap-2">
                <Globe className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Build a web app frontend around it
              </li>
              <li className="flex gap-2">
                <Globe className="h-4 w-4 text-evalda-teal shrink-0 mt-0.5" />
                Bonus for MLOps, caching &amp; polished UI/UX
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
