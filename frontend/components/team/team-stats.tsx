import { Card } from "@/components/ui/card";

interface TeamStatsProps {
  submissionsCount: number;
  bestScore: number;
  membersCount: number;
}

export function TeamStats({
  submissionsCount,
  bestScore,
  membersCount,
}: TeamStatsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Accepted Submissions:
          </span>
          <span className="text-xl font-bold">{submissionsCount}</span>
        </div>
      </Card>

      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Best Score:
          </span>
          <span className="text-xl font-bold">{bestScore.toFixed(2)}</span>
        </div>
      </Card>

      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Team Members:
          </span>
          <span className="text-xl font-bold">{membersCount}</span>
          {membersCount >= 4 && (
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">
              (Max)
            </span>
          )}
        </div>
      </Card>
    </div>
  );
}
