import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";

const RULES = [
  "Teams are pre-assigned and have between 1 and 4 members.",
  "Each participant belongs to exactly one team.",
  "All submissions must be the team\u2019s own original work.",
  "Sharing code, model files, or solutions between teams is strictly prohibited.",
  "Probing the judge to reverse-engineer the hidden validation set is not allowed.",
  "Any attempt to exploit or circumvent the submission system results in immediate disqualification.",
  "Use of publicly available datasets and pre-trained models is permitted unless explicitly restricted by organizers.",
  "Each team has 20 accepted submission attempts. Use them wisely.",
];

export function RulesSection() {
  return (
    <>
      <H2 id="competition-rules">Competition Rules</H2>
      <DocsProse>
        By participating you agree to the following. Violations may result in disqualification.
      </DocsProse>

      <ul className="my-4 space-y-2 text-sm text-muted-foreground">
        {RULES.map((rule, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="text-muted-foreground/30 shrink-0 mt-0.5">—</span>
            {rule}
          </li>
        ))}
      </ul>

      <H2 id="academic-integrity">Academic Integrity</H2>
      <DocsProse>
        DataQuest is an academic competition. Submitted solutions must be designed and
        implemented by your team. Plagiarism — including copying solutions from other teams
        or prior competitions — is grounds for disqualification.
      </DocsProse>

      <Callout variant="danger" title="Zero-tolerance policy">
        Sharing solution archives between teams — even as &quot;reference&quot; — is
        a violation. Both the sharing and receiving teams will be disqualified.
      </Callout>

      <DocsDivider />
    </>
  );
}
