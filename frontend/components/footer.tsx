import Link from "next/link";
import Image from "next/image";

const resourceLinks = [
  { label: "Docs", href: "/docs" },
  { label: "FAQ", href: "/faq" },
  { label: "Leaderboard", href: "/leaderboard" },
];

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "Submit", href: "/submit" },
  { label: "Team", href: "/team" },
];

export function Footer() {
  return (
    <footer className="border-t bg-muted/30">
      <div className="max-w-5xl mx-auto px-5 py-8">
        <div className="flex flex-col sm:flex-row gap-8 sm:gap-12 mb-8">
          <div className="min-w-[120px]">
            <h4 className="text-xs font-semibold uppercase tracking-wider mb-3">Resources</h4>
            <ul className="space-y-2">
              {resourceLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-[120px]">
            <h4 className="text-xs font-semibold uppercase tracking-wider mb-3">Navigate</h4>
            <ul className="space-y-2">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:ml-auto">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/60 mb-3">
              Brought to you by
            </h4>
            <div className="flex flex-wrap items-center gap-3">
              <Image
                src="/cs_logo.svg"
                alt="CS Logo"
                width={48}
                height={48}
                className="h-8 w-auto block dark:hidden object-contain"
              />
              <Image
                src="/cs_logo_dark.svg"
                alt="CS Logo"
                width={48}
                height={48}
                className="h-8 w-auto hidden dark:block object-contain"
              />
              <span className="text-base font-light text-muted-foreground/40">×</span>
              <Image
                src="/do_logo.svg"
                alt="DO Logo"
                width={96}
                height={96}
                className="h-11 w-auto object-contain"
              />
              <span className="text-base font-light text-muted-foreground/40">×</span>
              <Image
                src="/acm_logo.svg"
                alt="ACM Logo"
                width={128}
                height={128}
                className="h-11 w-auto object-contain"
              />
            </div>
          </div>
        </div>

        <div className="border-t pt-5 flex justify-center">
          <p className="text-xs text-muted-foreground text-center">
            © 2026 Evalda. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
