import { cn } from "@/lib/utils";
import { Link as LinkIcon } from "lucide-react";

interface HeadingProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

export function H2({ id, children, className }: HeadingProps) {
  return (
    <h2
      id={id}
      className={cn(
        "group relative scroll-mt-20 mt-12 mb-4 text-xl font-semibold tracking-tight flex items-center gap-2",
        className,
      )}
    >
      {children}
      <a
        href={`#${id}`}
        className="opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity text-muted-foreground"
        aria-label={`Link to ${id}`}
      >
        <LinkIcon className="h-4 w-4" />
      </a>
    </h2>
  );
}

export function H3({ id, children, className }: HeadingProps) {
  return (
    <h3
      id={id}
      className={cn(
        "group relative scroll-mt-20 mt-8 mb-3 text-base font-semibold tracking-tight flex items-center gap-2",
        className,
      )}
    >
      {children}
      <a
        href={`#${id}`}
        className="opacity-0 group-hover:opacity-40 hover:!opacity-80 transition-opacity text-muted-foreground"
        aria-label={`Link to ${id}`}
      >
        <LinkIcon className="h-3.5 w-3.5" />
      </a>
    </h3>
  );
}

export function DocsProse({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("text-sm leading-7 text-muted-foreground mb-4", className)}>
      {children}
    </p>
  );
}

export function DocsDivider() {
  return <hr className="my-10 border-border/60" />;
}
