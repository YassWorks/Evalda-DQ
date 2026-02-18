"use client";

import { Card } from "@/components/ui/card";

interface AttemptsRemainingProps {
  remaining: number;
  max: number;
}

function getAttemptColor(remaining: number, max: number): { bg: string; border: string; text: string } {
  const percentage = remaining / max;
  
  if (percentage > 0.75) {
    return { bg: "bg-[#86efac]/20", border: "border-[#86efac]/50", text: "text-[#14532d] dark:text-[#86efac]" };
  } else if (percentage > 0.5) {
    return { bg: "bg-[#4ade80]/20", border: "border-[#4ade80]/50", text: "text-[#14532d] dark:text-[#4ade80]" };
  } else if (percentage > 0.35) {
    return { bg: "bg-[#facc15]/20", border: "border-[#facc15]/50", text: "text-[#713f12] dark:text-[#facc15]" };
  } else if (percentage > 0.2) {
    return { bg: "bg-[#f97316]/20", border: "border-[#f97316]/50", text: "text-[#7c2d12] dark:text-[#fb923c]" };
  } else if (percentage > 0.1) {
    return { bg: "bg-[#ef4444]/20", border: "border-[#ef4444]/50", text: "text-[#7f1d1d] dark:text-[#f87171]" };
  } else {
    return { bg: "bg-[#b91c1c]/20", border: "border-[#b91c1c]/50", text: "text-[#7f1d1d] dark:text-[#fca5a5]" };
  }
}

export function AttemptsRemaining({ remaining, max }: AttemptsRemainingProps) {
  const colors = getAttemptColor(remaining, max);

  return (
    <Card className={`inline-flex items-center px-2 py-1 mt-2 rounded-full border bg-card/50 backdrop-blur-sm ${colors.bg} ${colors.border}`}>
      <span className={`${colors.text} font-medium text-xs`}>
        {remaining} / {max} attempts remaining
      </span>
    </Card>
  );
}
