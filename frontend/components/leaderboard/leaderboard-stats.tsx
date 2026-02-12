import { Card } from "@/components/ui/card";

interface LeaderboardStatsProps {
  totalTeams: number;
  totalSubmissions: number;
  topScore: number;
}

export function LeaderboardStats({
  totalTeams,
  totalSubmissions,
  topScore,
}: LeaderboardStatsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Teams Competing:
          </span>
          <span className="text-xl font-bold">{totalTeams}</span>
        </div>
      </Card>

      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Total Submissions:
          </span>
          <span className="text-xl font-bold">{totalSubmissions}</span>
        </div>
      </Card>

      <Card className="flex items-center px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
            Top Score:
          </span>
          <span className="text-xl font-bold">{topScore.toFixed(2)}</span>
        </div>
      </Card>
    </div>
  );
}
