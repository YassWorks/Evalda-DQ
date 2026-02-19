import { LeaveTeamDialog } from "@/components/team/leave-team-dialog";

interface TeamHeaderProps {
  teamName: string;
}

export function TeamHeader({ teamName }: TeamHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{teamName}</h1>
        <p className="text-muted-foreground">Team Dashboard</p>
      </div>
      <div className="shrink-0">
        <LeaveTeamDialog teamName={teamName} />
      </div>
    </div>
  );
}
