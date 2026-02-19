import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { CodeBlock, InlineCode } from "@/components/docs/blocks/code-block";

const METRICS = [
  {
    metric: "Accuracy",
    formula: "correct / total",
    description:
      "Fraction of test samples where your predicted label matches the ground truth.",
  },
  {
    metric: "Score",
    formula: "weighted composite",
    description:
      "Final leaderboard score combining accuracy and size penalty as described above.",
  },
  {
    metric: "Size",
    formula: "archive bytes (MB)",
    description: "Total size of the submitted .zip archive. Smaller is generally better.",
  },
  {
    metric: "Latency",
    formula: "ms (final round only)",
    description: "Inference latency measured during final evaluation, if applicable.",
  },
];

export function ScoringSection() {
  return (
    <>
      <H2 id="scoring-system">Scoring System</H2>
      <DocsProse>
        Each accepted submission receives a composite score computed from two components: the
        accuracy of your predictions and the size of your submission archive, used as a proxy for
        model complexity.
      </DocsProse>

      <CodeBlock
        language="formula"
        code={`score = (accuracy_weight × accuracy) − (size_penalty × size_mb)`}
      />

      <DocsProse>
        The exact weights and penalties are announced at the start of each competition round. Your
        best accepted submission score appears on the leaderboard — intermediate submissions never
        overwrite a higher score.
      </DocsProse>

      <Callout variant="info">
        During the final evaluation round, live inference latency may also be measured. Watch for
        announcements from organizers about changes to the scoring formula.
      </Callout>

      <H2 id="metrics-explained">Metrics Explained</H2>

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

      <DocsDivider />
    </>
  );
}
