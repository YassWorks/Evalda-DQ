import { H2, H3, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";

const ROWS = [
  {
    label: "Accepted",
    consumed: true,
    description: "Passes all checks, code executes successfully, and a score is returned.",
  },
  {
    label: "Rejected — security check",
    consumed: false,
    description: "Invalid .zip, wrong file structure, missing required files, or exceeds size limit.",
  },
  {
    label: "Rejected — build failure",
    consumed: false,
    description: "Dependencies from requirements.txt failed to install.",
  },
  {
    label: "Rejected — runtime error",
    consumed: false,
    description: "Your code threw an exception or timed out during execution.",
  },
];

export function SubmissionLimitsSection() {
  return (
    <>
      <H2 id="submission-limits">Submission Limits</H2>
      <DocsProse>
        Each team has <strong>20 submission attempts</strong> for the entire competition.
        Only <strong>accepted</strong> submissions count toward this limit — rejected
        ones are free.
      </DocsProse>

      <div className="rounded-lg border divide-y my-5 text-sm overflow-hidden">
        {ROWS.map((row) => (
          <div key={row.label} className="flex items-start gap-4 px-4 py-3">
            <span
              className={`text-xs font-medium rounded px-1.5 py-0.5 shrink-0 mt-0.5 whitespace-nowrap ${
                row.consumed
                  ? "bg-red-500/10 text-red-600 dark:text-red-400"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {row.consumed ? "consumes" : "free"}
            </span>
            <div>
              <p className="font-medium text-foreground">{row.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{row.description}</p>
            </div>
          </div>
        ))}
      </div>

      <DocsProse>
        Your remaining attempts are always visible on the{" "}
        <a href="/submit" className="text-foreground underline underline-offset-4">Submit page</a>.
      </DocsProse>

      <H3 id="leaderboard">Leaderboard</H3>
      <DocsProse>
        The leaderboard is <strong>anonymous by design</strong> — team names are hidden from
        everyone. You can only see your own team’s name on the board. Only your best
        accepted score is shown.
      </DocsProse>

      <Callout variant="warning" title="Blind window">
        During the final 2 hours of the competition, the leaderboard freezes.
        Scores are still recorded but rankings won’t update until the competition ends.
        Keep submitting — your best score still counts.
      </Callout>

      <DocsDivider />
    </>
  );
}
