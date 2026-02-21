import {
  H2,
  H3,
  DocsProse,
  DocsDivider,
} from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { CodeBlock, InlineCode } from "@/components/docs/blocks/code-block";

const METRICS = [
  {
    metric: "Macro F1-Score",
    description:
      "The harmonic mean of precision and recall, computed per class and averaged. Treats all 10 insurance bundles equally.",
  },
  {
    metric: "Size Penalty",
    description:
      "Penalizes large model files. A 0 MB model gets no penalty (1.0), a 100 MB model gets 0.5. Floors at 0.5.",
  },
  {
    metric: "Latency Penalty",
    description:
      "Penalizes slow predictions. 0 s gets no penalty (1.0), 0.5 s gets 0.5. Floors at 0.5. Only predict() is timed.",
  },
  {
    metric: "Final Score",
    description:
      "Your leaderboard score. Higher is better. Only your best accepted submission counts.",
  },
];

export function ScoringSection() {
  return (
    <>
      <H2 id="scoring-system">Scoring System</H2>
      <DocsProse>
        Your final score is a composite of three factors: Macro F1-Score,
        model file size, and inference latency.
      </DocsProse>

      <CodeBlock
        language="formula"
        code={`score = macro_f1 \u00d7 size_penalty \u00d7 duration_penalty

where:
  macro_f1         = (1/N) \u03a3 F1_i   (averaged over all N classes)
  size_penalty     = max(0.5, 1 \u2212 model_size_mb / 200)
  duration_penalty = max(0.5, 1 \u2212 predict_duration_seconds / 1)`}
      />

      <DocsProse>
        Both penalties floor at <InlineCode>0.5</InlineCode>, so even a huge or
        slow model can&apos;t lose more than half its F1 score. That said, a
        smaller and faster model <em>will</em> rank higher at equal F1.
      </DocsProse>

      <H3 id="metrics-explained">Metrics Breakdown</H3>

      <div className="grid sm:grid-cols-2 gap-4 my-5">
        {METRICS.map((m) => (
          <div
            key={m.metric}
            className="rounded-lg border bg-card p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{m.metric}</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {m.description}
            </p>
          </div>
        ))}
      </div>

      <Callout variant="tip" title="Optimize all three">
        Don&apos;t just chase F1. A lightweight, fast model with slightly lower
        F1 can outscore a bloated one. Balance all three metrics.
      </Callout>

      <DocsDivider />
    </>
  );
}
