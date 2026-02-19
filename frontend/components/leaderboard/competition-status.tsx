"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EyeOff, Clock, Timer, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CompetitionStatusProps {
  competitionStart: string | null;
  competitionEnd: string | null;
  blindStart: string | null;
  isBlind: boolean;
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSecs = Math.floor(ms / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

type Phase = "before" | "active" | "blind" | "ended";

function getPhase(
  now: Date,
  start: Date | null,
  end: Date | null,
  blind: Date | null
): Phase {
  if (!start || !end) return "active";
  if (now < start) return "before";
  if (now >= end) return "ended";
  if (blind && now >= blind) return "blind";
  return "active";
}

const PHASE_STYLES: Record<Phase, { icon: typeof Clock; badge: string; badgeClass: string; label: string }> = {
  before: {
    icon: Clock,
    badge: "Starting Soon",
    badgeClass: "bg-blue-500/10 text-blue-500 border-blue-500/30",
    label: "Competition starts in",
  },
  active: {
    icon: Timer,
    badge: "Live",
    badgeClass: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30 animate-pulse",
    label: "Time remaining",
  },
  blind: {
    icon: EyeOff,
    badge: "Blind Mode",
    badgeClass: "bg-amber-500/10 text-amber-500 border-amber-500/30 animate-pulse",
    label: "Scores frozen • Competition ends in",
  },
  ended: {
    icon: CheckCircle2,
    badge: "Ended",
    badgeClass: "bg-muted text-muted-foreground border-border",
    label: "Competition has ended",
  },
};

export function CompetitionStatus({
  competitionStart,
  competitionEnd,
  blindStart,
  isBlind,
}: CompetitionStatusProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const start = competitionStart ? new Date(competitionStart) : null;
  const end = competitionEnd ? new Date(competitionEnd) : null;
  const blind = blindStart ? new Date(blindStart) : null;

  // Use server's is_blind as authoritative source, but fall back to local calculation
  const localPhase = getPhase(now, start, end, blind);
  const phase = isBlind && localPhase === "active" ? "blind" : localPhase;
  const style = PHASE_STYLES[phase];
  const Icon = style.icon;

  let countdown = "";
  if (phase === "before" && start) {
    countdown = formatCountdown(start.getTime() - now.getTime());
  } else if (phase === "active" && end) {
    countdown = formatCountdown(end.getTime() - now.getTime());
  } else if (phase === "blind" && end) {
    countdown = formatCountdown(end.getTime() - now.getTime());
  }

  if (!competitionStart && !competitionEnd) return null;

  return (
    <Card
      className={cn(
        "w-full p-3 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-4"
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="text-sm text-muted-foreground">{style.label}</span>
        <Badge variant="outline" className={cn("text-[10px] sm:text-xs", style.badgeClass)}>
          {style.badge}
        </Badge>
      </div>
      {phase !== "ended" && countdown && (
        <span className="font-mono text-lg sm:text-xl font-bold tabular-nums tracking-wider">
          {countdown}
        </span>
      )}
    </Card>
  );
}
