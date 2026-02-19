export interface NavItem {
  id: string;
  title: string;
  href: string;
  badge?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const docsNav: NavGroup[] = [
  {
    label: "Getting Started",
    items: [
      { id: "introduction", title: "Introduction", href: "/docs#introduction" },
      { id: "quick-start", title: "Quick Start", href: "/docs#quick-start" },
      { id: "platform-overview", title: "Platform Overview", href: "/docs#platform-overview" },
    ],
  },
  {
    label: "Phase 1: Model",
    items: [
      { id: "the-dataset", title: "The Dataset", href: "/docs#the-dataset" },
      { id: "solution-template", title: "solution.py Template", href: "/docs#solution-template" },
      { id: "the-environment", title: "The Environment", href: "/docs#the-environment" },
      { id: "submission-format", title: "Packaging", href: "/docs#submission-format" },
    ],
  },
  {
    label: "Scoring & Limits",
    items: [
      { id: "scoring-system", title: "Scoring System", href: "/docs#scoring-system" },
      { id: "submission-limits", title: "Submission Limits", href: "/docs#submission-limits" },
      { id: "leaderboard", title: "Leaderboard", href: "/docs#leaderboard" },
    ],
  },
  {
    label: "Phase 2: Application",
    items: [
      { id: "phase-2", title: "Build Your App", href: "/docs#phase-2" },
    ],
  },
  {
    label: "Teams & Rules",
    items: [
      { id: "your-team", title: "Your Team", href: "/docs#your-team" },
      { id: "competition-rules", title: "Competition Rules", href: "/docs#competition-rules" },
      { id: "academic-integrity", title: "Academic Integrity", href: "/docs#academic-integrity" },
    ],
  },
  {
    label: "Reference",
    items: [
      { id: "allowed-model-formats", title: "Model Formats", href: "/docs#allowed-model-formats" },
      { id: "submission-constraints", title: "Constraints", href: "/docs#submission-constraints" },
    ],
  },
];
