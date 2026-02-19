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
  { id: "competition-format", text: "Competition Format", level: 3 },
  { id: "quick-start", text: "Quick Start", level: 2 },
  { id: "platform-overview", text: "Platform Overview", level: 2 },
  { id: "phase-1", text: "Phase 1: Build Your Model", level: 2 },
  { id: "the-dataset", text: "The Dataset", level: 3 },
  { id: "solution-template", text: "The solution.py Template", level: 3 },
  { id: "the-environment", text: "The Environment", level: 3 },
  { id: "submission-format", text: "Packaging Your Submission", level: 3 },
  { id: "scoring-system", text: "Scoring System", level: 2 },
  { id: "metrics-explained", text: "Metrics Breakdown", level: 3 },
  { id: "submission-limits", text: "Submission Limits", level: 2 },
  { id: "leaderboard", text: "Leaderboard", level: 3 },
  { id: "phase-2", text: "Phase 2: Build Your App", level: 2 },
  { id: "your-team", text: "Your Team", level: 2 },
  { id: "competition-rules", text: "Competition Rules", level: 2 },
  { id: "academic-integrity", text: "Academic Integrity", level: 2 },
  { id: "allowed-model-formats", text: "Allowed Model Formats", level: 2 },
  { id: "submission-constraints", text: "Submission Constraints", level: 2 },
];

export default function DocsPage() {
  return (
    <DocsShell toc={TOC}>
      {/* Page header */}
      <div className="mb-10 space-y-2 pb-8 border-b">
        <Badge variant="secondary" className="text-xs">v1.2</Badge>
        <h1 className="text-3xl font-bold tracking-tight">Documentation</h1>
        <p className="text-muted-foreground text-base leading-relaxed max-w-2xl">
          Everything you need for the DataQuest hackathon — how to submit, how scoring works,
          and what’s expected in each phase.
        </p>
      </div>

      <IntroductionSection />
      <QuickStartSection />
      <PlatformOverviewSection />
      <FileFormatSection />
      <ScoringSection />
      <SubmissionLimitsSection />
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
