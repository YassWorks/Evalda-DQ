import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";

const AREAS = [
  {
    title: "Submit",
    href: "/submit",
    description: "Upload your .zip submission and watch the evaluation progress live.",
  },
  {
    title: "Team",
    href: "/team",
    description:
      "See your team, members, submission history, and submit your Phase 2 repo link.",
  },
  {
    title: "Leaderboard",
    href: "/leaderboard",
    description:
      "Anonymous rankings updated after every accepted submission. Your team name is only visible to you.",
  },
  {
    title: "Docs",
    href: "/docs",
    description: "You are here. Everything you need to know about the competition.",
  },
];

export function PlatformOverviewSection() {
  return (
    <>
      <H2 id="platform-overview">Platform Overview</H2>
      <DocsProse>
        Evalda has four main areas, all accessible from the navigation bar.
      </DocsProse>

      <div className="grid sm:grid-cols-2 gap-3 my-5">
        {AREAS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="group rounded-lg border bg-card p-4 hover:bg-muted/40 transition-colors"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-semibold">{item.title}</span>
              <span className="text-muted-foreground/30 group-hover:text-muted-foreground/70 transition-colors text-xs">
                →
              </span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {item.description}
            </p>
          </a>
        ))}
      </div>

      <DocsDivider />
    </>
  );
}
