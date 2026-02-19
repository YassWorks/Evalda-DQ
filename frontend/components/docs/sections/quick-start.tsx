import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { StepList } from "@/components/docs/blocks/step-list";
import { InlineCode } from "@/components/docs/blocks/code-block";

export function QuickStartSection() {
  return (
    <>
      <H2 id="quick-start">Quick Start</H2>
      <DocsProse>
        From sign-up to your first score in 5 steps.
      </DocsProse>

      <StepList
        steps={[
          {
            title: "Register",
            children: (
              <>
                Head to the{" "}
                <a href="/auth/sign-up" className="text-foreground underline underline-offset-4">
                  sign-up page
                </a>{" "}
                and register with the <strong>same email you used in the registration form</strong>.
                Your team is pre-assigned — you’ll be placed automatically.
              </>
            ),
          },
          {
            title: "Check your team",
            children: (
              <>
                Go to the{" "}
                <a href="/team" className="text-foreground underline underline-offset-4">
                  Team Dashboard
                </a>
                {" "}and confirm your team and teammates are correct.
                If something’s off, contact the organizers immediately.
              </>
            ),
          },
          {
            title: "Train your model",
            children: (
              <>
                Download the dataset, explore, and train your model using any Python ML
                framework you want. Then fill in the 3 functions in{" "}
                <InlineCode>solution.py</InlineCode> (see{" "}
                <a href="#solution-template" className="text-foreground underline underline-offset-4">
                  template below
                </a>).
              </>
            ),
          },
          {
            title: "Package & submit",
            children: (
              <>
                Zip exactly 3 files: <InlineCode>solution.py</InlineCode>,{" "}
                <InlineCode>model.*</InlineCode>, and{" "}
                <InlineCode>requirements.txt</InlineCode>.
                Upload the <InlineCode>.zip</InlineCode> on the{" "}
                <a href="/submit" className="text-foreground underline underline-offset-4">
                  Submit page
                </a>.
              </>
            ),
          },
          {
            title: "Get your score",
            children: (
              <>
                Evalda installs your dependencies, runs your code against the hidden
                validation set, and streams your score back in real time.
                Track all attempts on the Team Dashboard.
              </>
            ),
          },
        ]}
      />

      <DocsDivider />
    </>
  );
}
