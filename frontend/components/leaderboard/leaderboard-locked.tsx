"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Lock } from "lucide-react";

interface LeaderboardLockedProps {
  revealDate: string;
}

function getTimeRemaining(target: Date) {
  const now = new Date();
  const diff = target.getTime() - now.getTime();

  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  return { days, hours, minutes, seconds };
}

export function LeaderboardLocked({ revealDate }: LeaderboardLockedProps) {
  const target = new Date(revealDate);
  const [timeLeft, setTimeLeft] = useState(getTimeRemaining(target));

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = getTimeRemaining(target);
      setTimeLeft(remaining);

      if (!remaining) {
        clearInterval(interval);
        window.location.reload();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [target]);

  const formattedDate = target.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-16 gap-6">
        <div className="rounded-full bg-muted p-4">
          <Lock className="h-8 w-8 text-muted-foreground" />
        </div>

        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold">
            Leaderboard Not Available Yet
          </h2>
          <p className="text-muted-foreground max-w-md">
            The leaderboard will be revealed on{" "}
            <span className="font-medium text-foreground">{formattedDate}</span>.
            Keep working on your submissions!
          </p>
        </div>

        {timeLeft && (
          <div className="grid grid-cols-4 gap-4 mt-2">
            {[
              { label: "Days", value: timeLeft.days },
              { label: "Hours", value: timeLeft.hours },
              { label: "Minutes", value: timeLeft.minutes },
              { label: "Seconds", value: timeLeft.seconds },
            ].map(({ label, value }) => (
              <div key={label} className="flex flex-col items-center">
                <span className="text-3xl font-bold font-mono tabular-nums">
                  {String(value).padStart(2, "0")}
                </span>
                <span className="text-xs text-muted-foreground uppercase tracking-wider">
                  {label}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
