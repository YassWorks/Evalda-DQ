import { LeaveTeamDialog } from "@/components/team/leave-team-dialog";

interface TeamHeaderProps {
  teamName: string;
}

export function TeamHeader({ teamName }: TeamHeaderProps) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{teamName}</h1>
        <p className="text-muted-foreground">Team Dashboard</p>
      </div>
      <LeaveTeamDialog teamName={teamName} />
    </div>
  );
}
