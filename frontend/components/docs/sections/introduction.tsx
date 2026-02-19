import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";

export function IntroductionSection() {
  return (
    <>
      <H2 id="introduction">Introduction</H2>

      <H3 id="what-is-evalda">What is Evalda?</H3>
      <DocsProse>
        Evalda is the automated judge platform for the DataQuest hackathon, organized by
        the IEEE INSAT SB Computer Society Chapter and ACM INSAT. You train a machine learning
        model, submit it, and Evalda runs it against a hidden validation set — returning your
        score in real time.
      </DocsProse>

      <H3 id="competition-format">Competition Format</H3>
      <DocsProse>
        DataQuest is a <strong>10-hour, 2-phase</strong> hackathon.
      </DocsProse>

      <div className="my-6 rounded-lg border bg-muted/30 overflow-hidden text-sm">
        <div className="flex items-start gap-3 px-4 py-3 border-b">
          <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">1.</span>
          <span className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Phase 1 — Model</strong> (7 hours): Train your ML model on the provided
            dataset. Write the 3 required functions in{" "}
            <code className="relative rounded bg-muted px-[0.35em] py-[0.15em] font-mono text-[0.875em] font-medium">solution.py</code>.
            Package it with your model file and{" "}
            <code className="relative rounded bg-muted px-[0.35em] py-[0.15em] font-mono text-[0.875em] font-medium">requirements.txt</code>,
            zip, and submit. Evalda runs your code and scores it automatically.
          </span>
        </div>
        <div className="flex items-start gap-3 px-4 py-3">
          <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">2.</span>
          <span className="text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Phase 2 — Application</strong> (3 hours): Build an inference API and a small
            web app that wraps your trained model. Submit a GitHub repo link on the Team Dashboard.
            Bonus points for MLOps additions, caching, and polished UI/UX.
          </span>
        </div>
      </div>

      <Callout variant="info" title="Fully automated judging">
        All Phase 1 submissions are evaluated automatically — no human review.
        Your code is executed in a sandboxed container and results stream to your browser in real time.
      </Callout>

      <DocsDivider />
    </>
  );
}
