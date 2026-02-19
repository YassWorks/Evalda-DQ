"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { TeamJoinCodeBadge } from "@/components/team/team-join-code-badge";
import { TeamHeader } from "@/components/team/team-header";
import { TeamStats } from "@/components/team/team-stats";
import { TeamMembersTable } from "@/components/team/team-members-table";
import { TeamRepoLink } from "@/components/team/team-repo-link";
import { TeamSubmissionsHistory } from "@/components/team/team-submissions-history";
import type { Team, TeamMember } from "@/lib/types";

interface TeamInfoProps {
  team: Team | null;
  members: TeamMember[];
  currentUserId: string;
}

export function TeamInfo({ team, members, currentUserId }: TeamInfoProps) {
  if (!team) {
    return (
      <Alert>
        <AlertDescription>Team information not available</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 relative">
      <TeamJoinCodeBadge joinCode={team.join_code} />
      <TeamHeader teamName={team.name} />
      <TeamStats
        submissionsCount={team.submissions_count}
        bestScore={team.best_score}
        membersCount={members.length}
      />
      <TeamMembersTable
        members={members}
        currentUserId={currentUserId}
        creatorId={team.creator_id}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 min-w-0">
        <TeamRepoLink
          teamId={team.id}
          currentRepoLink={team.github_repo_link}
        />
        <TeamSubmissionsHistory />
      </div>
    </div>
  );
}
