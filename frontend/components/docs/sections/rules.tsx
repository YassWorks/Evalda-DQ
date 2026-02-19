import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";

const RULES = [
  "Teams must have between 1 and 4 members.",
  "Each participant may only belong to one team at a time.",
  "Submissions must be the team's own original work.",
  "Sharing prediction files between teams is strictly prohibited.",
  "Probing the judge with crafted inputs to reverse-engineer the test set is not allowed.",
  "Any attempt to exploit or circumvent the submission system results in immediate disqualification.",
  "Use of publicly available datasets and pre-trained models is permitted unless restricted.",
];

export function RulesSection() {
  return (
    <>
      <H2 id="competition-rules">Competition Rules</H2>
      <DocsProse>
        Participation in Evalda implies acceptance of the following rules. Violations may result
        in disqualification.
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
        DataQuest is an academic competition. All tenets of academic integrity apply. Submitted
        solutions must be designed and implemented by team members. Plagiarism, including copying
        solutions from other teams or from prior competitions, is grounds for disqualification and
        may be reported to academic authorities.
      </DocsProse>

      <Callout variant="danger" title="Zero-tolerance policy">
        Sharing full solution archives between competing teams — even as &quot;reference&quot; —
        is considered a violation. Both the sharing and receiving teams will be disqualified.
      </Callout>

      <DocsDivider />
    </>
  );
}
