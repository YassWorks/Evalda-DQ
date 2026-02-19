import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";

const ROWS = [
  {
    label: "Accepted submission",
    consumed: true,
    description: "Passes all validation checks and receives a score.",
  },
  {
    label: "Rejected — format error",
    consumed: false,
    description: "Invalid CSV structure, wrong columns, mismatched row count.",
  },
  {
    label: "Rejected — file error",
    consumed: false,
    description: "Archive is corrupt, too large, or not a .zip file.",
  },
  {
    label: "Processing timeout",
    consumed: false,
    description: "Judge timed out. Contact organizers with your submission ID.",
  },
];

export function SubmissionLimitsSection() {
  return (
    <>
      <H2 id="submission-limits">Submission Limits</H2>
      <DocsProse>
        Each team is allocated a fixed number of submission attempts for the duration of the
        competition. The current allocation is visible on the Submit page next to the upload
        button.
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

      <DocsDivider />
    </>
  );
}
