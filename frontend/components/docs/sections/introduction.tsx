import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";
import { InlineCode } from "@/components/docs/blocks/code-block";

export function IntroductionSection() {
  return (
    <>
      <H2 id="introduction">Introduction</H2>

      <H3 id="what-is-evalda">What is Evalda?</H3>
      <DocsProse>
        Evalda is the online judge platform powering the DataQuest competition, organized in
        collaboration with the ACM Student Chapter and the Computer Science department. It accepts
        your model&apos;s prediction output, validates it against a hidden test set, and returns a
        real-time evaluation score based on accuracy and submission size.
      </DocsProse>

      <Callout variant="info" title="Evaluation is automated">
        All submissions are evaluated automatically without human review. Results are streamed to
        your browser within seconds of uploading.
      </Callout>

      <H3 id="how-it-works">How it works</H3>
      <DocsProse>
        The competition follows a structured flow from account creation through to leaderboard
        placement. Each team uploads their solution (up to the allowed attempt limit), receives a
        score instantly, and the best score is recorded on the leaderboard.
      </DocsProse>

      <div className="my-6 rounded-lg border bg-muted/30 overflow-hidden text-sm">
        {[
          ["1", <>Register &amp; verify your account using your institutional email.</>],
          ["2", <>Create or join a team — teams have a hard cap of 4 members.</>],
          ["3", <>Download the dataset from the competition page and train your model.</>],
          ["4", <>Package your predictions as a <InlineCode>.zip</InlineCode> archive and submit.</>],
          ["5", <>Receive a score in real time. Track your progress on the leaderboard.</>],
        ].map(([n, text], i, arr) => (
          <div
            key={String(n)}
            className={`flex items-start gap-3 px-4 py-3 ${i < arr.length - 1 ? "border-b" : ""}`}
          >
            <span className="font-mono text-xs text-muted-foreground/40 mt-0.5 shrink-0 w-4">
              {n}.
            </span>
            <span className="text-muted-foreground leading-relaxed">{text}</span>
          </div>
        ))}
      </div>

      <DocsDivider />
    </>
  );
}
