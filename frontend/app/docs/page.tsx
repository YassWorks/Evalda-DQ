import type { TocItem } from "@/components/docs/docs-on-this-page";
import { DocsShell } from "@/components/docs/docs-shell";
import { IntroductionSection } from "@/components/docs/sections/introduction";
import { QuickStartSection } from "@/components/docs/sections/quick-start";
import { PlatformOverviewSection } from "@/components/docs/sections/platform-overview";
import { FileFormatSection } from "@/components/docs/sections/file-format";
import { SubmissionLimitsSection } from "@/components/docs/sections/submission-limits";
import { ScoringSection } from "@/components/docs/sections/scoring";
import { TeamManagementSection } from "@/components/docs/sections/team-management";
import { RulesSection } from "@/components/docs/sections/rules";
import { ReferenceSection } from "@/components/docs/sections/reference";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Documentation - Evalda",
  description: "Full platform documentation for the Evalda online judge.",
};

const TOC: TocItem[] = [
  { id: "introduction", text: "Introduction", level: 2 },
  { id: "what-is-evalda", text: "What is Evalda?", level: 3 },
  { id: "how-it-works", text: "How it works", level: 3 },
  { id: "quick-start", text: "Quick Start", level: 2 },
  { id: "platform-overview", text: "Platform Overview", level: 2 },
  { id: "preparing-your-solution", text: "Preparing Your Solution", level: 2 },
  { id: "file-format", text: "File Format", level: 2 },
  { id: "predictions-csv-format", text: "predictions.csv format", level: 3 },
  { id: "archive-structure", text: "Archive structure", level: 3 },
  { id: "submission-limits", text: "Submission Limits", level: 2 },
  { id: "scoring-system", text: "Scoring System", level: 2 },
  { id: "metrics-explained", text: "Metrics Explained", level: 2 },
  { id: "creating-a-team", text: "Creating a Team", level: 2 },
  { id: "joining-a-team", text: "Joining a Team", level: 2 },
  { id: "managing-members", text: "Managing Members", level: 2 },
  { id: "competition-rules", text: "Competition Rules", level: 2 },
  { id: "academic-integrity", text: "Academic Integrity", level: 2 },
  { id: "predictions-csv-schema", text: "predictions.csv Schema", level: 2 },
  { id: "error-codes", text: "Error Codes", level: 2 },
];

export default function DocsPage() {
  return (
    <DocsShell toc={TOC}>
      {/* Page header */}
      <div className="mb-10 space-y-2 pb-8 border-b">
        <Badge variant="secondary" className="text-xs">v1.0</Badge>
        <h1 className="text-3xl font-bold tracking-tight">Documentation</h1>
        <p className="text-muted-foreground text-base leading-relaxed max-w-2xl">
          Complete reference for the Evalda platform — submissions, scoring, teams, and
          competition guidelines.
        </p>
      </div>

      <IntroductionSection />
      <QuickStartSection />
      <PlatformOverviewSection />
      <FileFormatSection />
      <SubmissionLimitsSection />
      <ScoringSection />
      <TeamManagementSection />
      <RulesSection />
      <ReferenceSection />

      {/* Page footer */}
      <div className="mt-16 pt-8 border-t flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Last updated Feb 2026</span>
        <a
          href="/faq"
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          FAQ →
        </a>
      </div>
    </DocsShell>
  );
}
