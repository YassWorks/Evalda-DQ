"use client";

import { Info, Lightbulb, AlertTriangle, OctagonX } from "lucide-react";
import { cn } from "@/lib/utils";

type CalloutVariant = "info" | "tip" | "warning" | "danger";

interface CalloutProps {
  variant?: CalloutVariant;
  title?: string;
  children: React.ReactNode;
}

const variants: Record<
  CalloutVariant,
  { icon: React.ElementType; classes: string; titleColor: string }
> = {
  info: {
    icon: Info,
    classes: "border-blue-500/30 bg-blue-500/5 text-blue-900 dark:text-blue-200",
    titleColor: "text-blue-700 dark:text-blue-300",
  },
  tip: {
    icon: Lightbulb,
    classes: "border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-200",
    titleColor: "text-emerald-700 dark:text-emerald-300",
  },
  warning: {
    icon: AlertTriangle,
    classes: "border-yellow-500/30 bg-yellow-500/5 text-yellow-900 dark:text-yellow-200",
    titleColor: "text-yellow-700 dark:text-yellow-300",
  },
  danger: {
    icon: OctagonX,
    classes: "border-red-500/30 bg-red-500/5 text-red-900 dark:text-red-200",
    titleColor: "text-red-700 dark:text-red-300",
  },
};

export function Callout({
  variant = "info",
  title,
  children,
}: CalloutProps) {
  const { icon: Icon, classes, titleColor } = variants[variant];

  return (
    <div className={cn("rounded-lg border px-4 py-3.5 my-6 flex gap-3", classes)}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0 opacity-80" />
      <div className="space-y-1 text-sm leading-relaxed">
        {title && <p className={cn("font-semibold", titleColor)}>{title}</p>}
        <div className="opacity-90">{children}</div>
      </div>
    </div>
  );
}
