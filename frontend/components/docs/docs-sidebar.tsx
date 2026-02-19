"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { docsNav, type NavGroup } from "@/components/docs/nav-config";
import { Badge } from "@/components/ui/badge";

interface DocsSidebarProps {
  activeHash?: string;
  onNavigate?: () => void;
}

function NavGroupSection({
  group,
  activeHash,
  onNavigate,
}: {
  group: NavGroup;
  activeHash: string;
  onNavigate?: () => void;
}) {
  const isGroupActive = group.items.some(
    (item) => item.href.split("#")[1] === activeHash,
  );
  const [open, setOpen] = useState(true);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-center justify-between px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70 hover:text-muted-foreground transition-colors group select-none">
        <span>{group.label}</span>
        <ChevronDown
          className={cn(
            "h-3 w-3 transition-transform duration-200",
            !open && "-rotate-90",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-none">
        <ul className="mt-0.5 space-y-0.5 pb-3">
          {group.items.map((item) => {
            const anchor = item.href.split("#")[1];
            const isActive = anchor === activeHash;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-all duration-150",
                    isActive
                      ? "bg-primary/8 text-foreground font-medium border-l-2 border-primary ml-0 pl-[7px]"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60 ml-0",
                  )}
                >
                  {item.title}
                  {item.badge && (
                    <Badge
                      variant={item.badge === "new" ? "default" : "secondary"}
                      className="h-4 px-1 text-[9px] leading-none"
                    >
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function DocsSidebar({ activeHash = "", onNavigate }: DocsSidebarProps) {
  return (
    <nav className="flex flex-col gap-1 py-6 pr-4 pl-7">
      {docsNav.map((group) => (
        <NavGroupSection
          key={group.label}
          group={group}
          activeHash={activeHash}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  );
}
