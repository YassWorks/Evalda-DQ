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
        collaboration with the IEEE INSAT SB Computer Society Chapter and ACM INSAT. It accepts
        your solution file, validates it against a hidden test set, and returns a
        real-time evaluation score based on accuracy and performance.
      </DocsProse>

      <Callout variant="info" title="Evaluation is automated">
        All submissions are evaluated automatically without human review. Results are streamed to
        your browser within seconds of uploading.
      </Callout>

      <H3 id="how-it-works">How it works</H3>
      <DocsProse>
        The competition follows a structured 2 phase format. The first phase is <b>7 hour long</b> and is fully automated.
        You'll download the training data, develop your model locally, and submit predictions (see format below).
        The second phase is a <b>3 hour long</b> final sprint where you'll submit a github repository
        containing your code for an application that wraps your model and serves predictions through an API.
      </DocsProse>

      <div className="my-6 rounded-lg border bg-muted/30 overflow-hidden text-sm">
        {[
          ["1", <>Register &amp; You'll automatically join your team.</>],
          ["2", <>Download the dataset from the competition page and train your model.</>],
          ["3", <>Package your predictions as a <InlineCode>.zip</InlineCode> archive and submit.</>],
          ["4", <>Receive a score in real time. Track your progress on the leaderboard.</>],
          ["5", <>Submit your final code repository in the team dashboard for the second phase.</>],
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
