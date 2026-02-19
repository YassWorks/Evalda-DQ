import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { InlineCode } from "@/components/docs/blocks/code-block";

export function TeamManagementSection() {
  return (
    <>
      <H2 id="phase-2">Phase 2: Build Your App</H2>
      <DocsProse>
        In the final 3 hours, your goal shifts from model training to building a
        complete application around your model.
      </DocsProse>

      <div className="my-6 rounded-lg border bg-muted/30 overflow-hidden text-sm">
        <div className="flex items-start gap-3 px-4 py-3 border-b">
          <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">•</span>
          <span className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Inference API</strong> — Serve predictions
            through an HTTP endpoint.
          </span>
        </div>
        <div className="flex items-start gap-3 px-4 py-3 border-b">
          <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">•</span>
          <span className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Web App</strong> — Build a small frontend
            that wraps your model in a user-friendly interface.
          </span>
        </div>
        <div className="flex items-start gap-3 px-4 py-3">
          <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">•</span>
          <span className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Submit</strong> — Paste your GitHub repository
            link on the{" "}
            <a href="/team" className="text-foreground underline underline-offset-4">Team Dashboard</a>.
            No automated judging for Phase 2 — it will be reviewed manually.
          </span>
        </div>
      </div>

      <Callout variant="tip" title="Bonus points">
        Any effort beyond the basics will earn extra credit: MLOps additions (CI/CD,
        containerization, monitoring), caching layers, polished UI/UX, or creative
        features. There are no fixed criteria — impress the reviewers.
      </Callout>

      <H2 id="your-team">Your Team</H2>
      <DocsProse>
        Teams are <strong>pre-assigned</strong> based on the registration form you filled
        out before the competition. When you sign up on Evalda with the same email, you’ll
        be placed into your team automatically.
      </DocsProse>
      <DocsProse>
        There is nothing to create or join. Just register and verify on the{" "}
        <a href="/team" className="text-foreground underline underline-offset-4">Team Dashboard</a>{" "}
        that everything looks correct. If there’s an issue, contact the organizers immediately.
      </DocsProse>

      <DocsDivider />
    </>
  );
}
