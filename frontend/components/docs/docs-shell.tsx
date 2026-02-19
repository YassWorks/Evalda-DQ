"use client";

import { useEffect, useState } from "react";
import { Menu, AlignLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { DocsSidebar } from "@/components/docs/docs-sidebar";
import { DocsOnThisPage, type TocItem } from "@/components/docs/docs-on-this-page";
import { Logo } from "@/components/layout/logo";
import Link from "next/link";

interface DocsShellProps {
  children: React.ReactNode;
  toc: TocItem[];
}

function useActiveHash() {
  const [hash, setHash] = useState("");

  useEffect(() => {
    const update = () => setHash(window.location.hash.replace("#", ""));
    update();
    window.addEventListener("hashchange", update, { passive: true });
    return () => window.removeEventListener("hashchange", update);
  }, []);

  // also detect from intersection observer
  useEffect(() => {
    const headings = document.querySelectorAll<HTMLElement>("h2[id], h3[id]");
    if (headings.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          const topmost = visible.reduce((a, b) =>
            a.boundingClientRect.top < b.boundingClientRect.top ? a : b,
          );
          setHash(topmost.target.id);
        }
      },
      { rootMargin: "-80px 0px -60% 0px", threshold: 0 },
    );

    headings.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return hash;
}

export function DocsShell({ children, toc }: DocsShellProps) {
  const activeHash = useActiveHash();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex w-full">
      {/* Desktop left sidebar */}
      <aside className="hidden lg:block w-56 xl:w-64 shrink-0 border-r">
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
          <ScrollArea className="h-full px-3">
            <DocsSidebar activeHash={activeHash} />
          </ScrollArea>
        </div>
      </aside>

      {/* Main content column */} {/* Centered */}
      <div className="flex-1 min-w-0 flex flex-col max-w-3xl w-full mx-auto">
        {/* Mobile top bar: sidebar toggle + on-this-page toggle */}
        <div className="lg:hidden flex items-center gap-2 px-4 py-2 border-b bg-background/95 backdrop-blur sticky top-14 z-30">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5 text-xs h-8">
                <Menu className="h-3.5 w-3.5" />
                Menu
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetHeader className="px-4 py-4 border-b">
                <SheetTitle asChild>
                  <Link href="/" onClick={() => setSidebarOpen(false)}>
                    <Logo />
                  </Link>
                </SheetTitle>
              </SheetHeader>
              <ScrollArea className="h-[calc(100vh-5rem)] px-3">
                <DocsSidebar
                  activeHash={activeHash}
                  onNavigate={() => setSidebarOpen(false)}
                />
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <Separator orientation="vertical" className="h-4" />

          {toc.length > 0 && (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 text-xs h-8">
                  <AlignLeft className="h-3.5 w-3.5" />
                  On this page
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-64 p-0">
                <SheetHeader className="px-5 py-4 border-b">
                  <SheetTitle className="text-sm">On this page</SheetTitle>
                </SheetHeader>
                <div className="px-4 py-2">
                  <DocsOnThisPage items={toc} />
                </div>
              </SheetContent>
            </Sheet>
          )}
        </div>

        {/* Docs body */}
        <main className="flex-1 px-5 sm:px-8 lg:px-10 xl:px-12 py-10 max-w-3xl w-full">
          {children}
        </main>
      </div>

      {/* Desktop right TOC */}
      {toc.length > 0 && (
        <aside className="hidden xl:block w-56 shrink-0 border-l">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">
            <ScrollArea className="h-full px-3">
              <DocsOnThisPage items={toc} />
            </ScrollArea>
          </div>
        </aside>
      )}
    </div>
  );
}
