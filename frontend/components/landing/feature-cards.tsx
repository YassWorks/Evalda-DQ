import { Brain, Zap, Shield, BarChart3 } from "lucide-react";

const FEATURES = [
  {
    icon: Brain,
    title: "Any Framework",
    description:
      "scikit-learn, PyTorch, TensorFlow, XGBoost, LightGBM — use whatever fits your approach.",
  },
  {
    icon: Zap,
    title: "Real-Time Scoring",
    description:
      "Submit your model and watch the evaluation stream live. Accuracy, size, and latency — scored instantly.",
  },
  {
    icon: Shield,
    title: "Sandboxed Execution",
    description:
      "Every submission runs in an isolated container. Your code, your dependencies, zero interference.",
  },
  {
    icon: BarChart3,
    title: "Live Leaderboard",
    description:
      "Anonymous rankings that update after every accepted submission. Only you can see your team name.",
  },
];

export function FeatureCards() {
  return (
    <section className="w-full max-w-5xl mx-auto px-5 py-16 sm:py-20">
      <div className="text-center mb-10">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Built for ML competitions
        </h2>
        <p className="text-muted-foreground mt-2 text-sm sm:text-base">
          Everything you need to focus on what matters — your model.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="card-glow group rounded-xl border bg-card p-6 transition-all duration-200 hover:border-evalda-teal/30"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-evalda-teal/10 text-evalda-teal">
                <f.icon className="h-4.5 w-4.5" />
              </div>
              <h3 className="font-semibold text-sm">{f.title}</h3>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {f.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
