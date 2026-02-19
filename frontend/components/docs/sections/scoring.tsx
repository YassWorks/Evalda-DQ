import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { CodeBlock, InlineCode } from "@/components/docs/blocks/code-block";

const METRICS = [
  {
    metric: "Accuracy",
    formula: "correct / total",
    description:
      "Fraction of predictions that exactly match the ground truth labels.",
  },
  {
    metric: "Size Penalty",
    formula: "max(0.5, 1 − size_mb / 100)",
    description:
      "Penalizes large model files. A 0 MB model gets no penalty (1.0), a 50 MB model gets 0.5. Floors at 0.5.",
  },
  {
    metric: "Latency Penalty",
    formula: "max(0.5, 1 − duration_s / 10)",
    description:
      "Penalizes slow predictions. 0s gets no penalty (1.0), 5s gets 0.5. Floors at 0.5. Only predict() is timed.",
  },
  {
    metric: "Final Score",
    formula: "accuracy × size × latency",
    description:
      "Your leaderboard score. Higher is better. Only your best accepted submission counts.",
  },
];

export function ScoringSection() {
  return (
    <>
      <H2 id="scoring-system">Scoring System</H2>
      <DocsProse>
        Your final score is a composite of three factors: prediction accuracy,
        model file size, and inference latency.
      </DocsProse>

      <CodeBlock
        language="formula"
        code={`score = accuracy × size_penalty × duration_penalty

where:
  accuracy         = correct_predictions / total_predictions
  size_penalty     = max(0.5, 1 − model_size_mb / 100)
  duration_penalty = max(0.5, 1 − predict_duration_seconds / 10)`}
      />

      <DocsProse>
        Both penalties floor at <InlineCode>0.5</InlineCode>, so even a huge or slow
        model can’t lose more than half its accuracy score. That said, a smaller
        and faster model <em>will</em> rank higher at equal accuracy.
      </DocsProse>

      <H3 id="metrics-explained">Metrics Breakdown</H3>

      <div className="grid sm:grid-cols-2 gap-4 my-5">
        {METRICS.map((m) => (
          <div key={m.metric} className="rounded-lg border bg-card p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{m.metric}</span>
              <InlineCode>{m.formula}</InlineCode>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">{m.description}</p>
          </div>
        ))}
      </div>

      <Callout variant="tip" title="Optimize all three">
        Don’t just chase accuracy. A lightweight, fast model with slightly lower
        accuracy can outscore a bloated one. Balance all three metrics.
      </Callout>

      <DocsDivider />
    </>
  );
}
