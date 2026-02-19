export interface NavItem {
  title: string;
  href: string;
  badge?: "new" | "updated";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const docsNav: NavGroup[] = [
  {
    label: "Getting Started",
    items: [
      { title: "Introduction", href: "/docs#introduction" },
      { title: "Quick Start", href: "/docs#quick-start" },
      { title: "Platform Overview", href: "/docs#platform-overview" },
    ],
  },
  {
    label: "Submissions",
    items: [
      { title: "Preparing Your Solution", href: "/docs#preparing-your-solution" },
      { title: "File Format", href: "/docs#file-format" },
      { title: "Submission Limits", href: "/docs#submission-limits" },
    ],
  },
  {
    label: "Scoring",
    items: [
      { title: "Scoring System", href: "/docs#scoring-system" },
      { title: "Metrics Explained", href: "/docs#metrics-explained" },
    ],
  },
  {
    label: "Team Management",
    items: [
      { title: "Creating a Team", href: "/docs#creating-a-team" },
      { title: "Joining a Team", href: "/docs#joining-a-team" },
      { title: "Managing Members", href: "/docs#managing-members" },
    ],
  },
  {
    label: "Rules & Integrity",
    items: [
      { title: "Competition Rules", href: "/docs#competition-rules" },
      { title: "Academic Integrity", href: "/docs#academic-integrity" },
    ],
  },
  {
    label: "Reference",
    items: [
      { title: "predictions.csv Schema", href: "/docs#predictions-csv-schema" },
      { title: "Error Codes", href: "/docs#error-codes" },
    ],
  },
];
