import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { StepList } from "@/components/docs/blocks/step-list";
import { InlineCode } from "@/components/docs/blocks/code-block";

export function QuickStartSection() {
  return (
    <>
      <H2 id="quick-start">Quick Start</H2>
      <DocsProse>
        Get from zero to your first submission in under 10 minutes.
      </DocsProse>

      <StepList
        steps={[
          {
            title: "Create your account",
            children: (
              <>
                Head to the{" "}
                <a href="/auth/sign-up" className="text-foreground underline underline-offset-4">
                  sign-up page
                </a>{" "}
                and register with your institutional email. Check your inbox for a confirmation
                link and click it to activate your account.
              </>
            ),
          },
          {
            title: "Create or join a team",
            children: (
              <>
                Navigate to the{" "}
                <a href="/team" className="text-foreground underline underline-offset-4">
                  Team Dashboard
                </a>
                . Either create a new team by entering a name, or ask a teammate for their join
                code and use <strong>Join a Team</strong>.
              </>
            ),
          },
          {
            title: "Prepare your predictions",
            children: (
              <>
                Train your model on the provided dataset. Generate predictions for the test set
                and write them to <InlineCode>predictions.csv</InlineCode> following the{" "}
                <a href="#file-format" className="text-foreground underline underline-offset-4">
                  file format requirements
                </a>
                .
              </>
            ),
          },
          {
            title: "Package your submission",
            children: (
              <>
                Zip your <InlineCode>predictions.csv</InlineCode> (and optionally your model
                files) into a single <InlineCode>.zip</InlineCode> archive under 50 MB.
              </>
            ),
          },
          {
            title: "Submit and watch",
            children: (
              <>
                Go to the{" "}
                <a href="/submit" className="text-foreground underline underline-offset-4">
                  Submit page
                </a>
                , upload your archive, and confirm. Your score will stream back in real time.
                View full history on your Team Dashboard.
              </>
            ),
          },
        ]}
      />

      <DocsDivider />
    </>
  );
}
