import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";

const AREAS = [
  {
    title: "Submit",
    href: "/submit",
    description: "Upload your ZIP archive and monitor evaluation progress in real time.",
  },
  {
    title: "Team",
    href: "/team",
    description:
      "Manage team membership, view your join code, update your GitHub repo link.",
  },
  {
    title: "Leaderboard",
    href: "/leaderboard",
    description:
      "See how your team ranks against others. Updates after every accepted submission.",
  },
  {
    title: "Docs",
    href: "/docs",
    description: "You are here. Complete platform reference and competition guidelines.",
  },
];

export function PlatformOverviewSection() {
  return (
    <>
      <H2 id="platform-overview">Platform Overview</H2>
      <DocsProse>
        Evalda consists of four main areas accessible from the navigation bar.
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
