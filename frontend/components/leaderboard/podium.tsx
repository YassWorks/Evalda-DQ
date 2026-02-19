"use client";

import { cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/lib/types";
import { Trophy, Medal, Award } from "lucide-react";

interface PodiumProps {
  top3: LeaderboardEntry[];
}

const PODIUM_CONFIG = [
  {
    // 1st place — displayed in center
    order: "order-2",
    height: "h-36 sm:h-44",
    barColor: "from-amber-400 to-yellow-500",
    glowColor: "shadow-amber-400/30",
    ringColor: "ring-amber-400",
    bgColor: "bg-amber-400/10",
    textColor: "text-amber-500",
    icon: Trophy,
    iconSize: "w-8 h-8 sm:w-10 sm:h-10",
    label: "1st",
    avatarSize: "w-16 h-16 sm:w-20 sm:h-20",
    nameSize: "text-sm sm:text-base font-bold",
    scoreSize: "text-xs sm:text-sm",
    mt: "-mt-4",
  },
  {
    // 2nd place — displayed on left
    order: "order-1",
    height: "h-24 sm:h-32",
    barColor: "from-slate-300 to-slate-400",
    glowColor: "shadow-slate-300/20",
    ringColor: "ring-slate-300",
    bgColor: "bg-slate-300/10",
    textColor: "text-slate-400",
    icon: Medal,
    iconSize: "w-6 h-6 sm:w-8 sm:h-8",
    label: "2nd",
    avatarSize: "w-12 h-12 sm:w-16 sm:h-16",
    nameSize: "text-xs sm:text-sm font-semibold",
    scoreSize: "text-xs",
    mt: "mt-4",
  },
  {
    // 3rd place — displayed on right
    order: "order-3",
    height: "h-20 sm:h-24",
    barColor: "from-orange-400 to-amber-600",
    glowColor: "shadow-orange-400/20",
    ringColor: "ring-orange-400",
    bgColor: "bg-orange-400/10",
    textColor: "text-orange-500",
    icon: Award,
    iconSize: "w-6 h-6 sm:w-8 sm:h-8",
    label: "3rd",
    avatarSize: "w-12 h-12 sm:w-16 sm:h-16",
    nameSize: "text-xs sm:text-sm font-semibold",
    scoreSize: "text-xs",
    mt: "mt-8",
  },
];

function PodiumSlot({
  entry,
  config,
  isBlind,
}: {
  entry: LeaderboardEntry | undefined;
  config: (typeof PODIUM_CONFIG)[number];
  isBlind?: boolean;
}) {
  const Icon = config.icon;

  if (!entry) return null;

  const displayName = entry.team_name || "???";

  return (
    <div
      className={cn(
        "flex flex-col items-center flex-1 min-w-0",
        config.order,
        config.mt
      )}
    >
      {/* Avatar / Icon circle */}
      <div
        className={cn(
          "relative rounded-full flex items-center justify-center ring-2 mb-2 sm:mb-3 transition-all",
          config.avatarSize,
          config.ringColor,
          config.bgColor
        )}
      >
        <Icon
          className={cn(config.iconSize, config.textColor)}
          strokeWidth={1.5}
        />
        {/* Rank badge */}
        <span
          className={cn(
            "absolute -bottom-1 -right-1 text-[10px] font-bold rounded-full w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center bg-background border",
            config.textColor
          )}
        >
          {config.label}
        </span>
      </div>

      {/* Name */}
      <span
        className={cn(
          "truncate max-w-full px-1 text-center",
          config.nameSize
        )}
        title={displayName}
      >
        {displayName}
      </span>

      {/* Score */}
      <span
        className={cn(
          "text-muted-foreground tabular-nums",
          config.scoreSize
        )}
      >
        {isBlind ? "—" : entry.best_score.toFixed(4)}
      </span>

      {/* Podium bar */}
      <div
        className={cn(
          "w-full rounded-t-lg mt-2 bg-gradient-to-t shadow-lg",
          config.height,
          config.barColor,
          config.glowColor
        )}
      />
    </div>
  );
}

export function Podium({ top3 }: PodiumProps) {
  if (top3.length === 0) return null;

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="flex items-end gap-2 sm:gap-3 px-2">
        {PODIUM_CONFIG.map((config, idx) => (
          <PodiumSlot
            key={idx}
            entry={top3[idx]}
            config={config}
          />
        ))}
      </div>
      {/* Stage floor */}
      <div className="h-1 w-full bg-gradient-to-r from-transparent via-border to-transparent" />
    </div>
  );
}
