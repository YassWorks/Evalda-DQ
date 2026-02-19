import { H2, DocsProse, DocsDivider } from "@/components/docs/blocks/headings";
import { Callout } from "@/components/docs/blocks/callout";

export function TeamManagementSection() {
  return (
    <>
      <H2 id="creating-a-team">Creating a Team</H2>
      <DocsProse>
        From the Team Dashboard, click <strong>Create a Team</strong> and enter a unique team
        name. You become the team leader automatically. A join code is generated instantly that
        you can share with up to 3 other participants.
      </DocsProse>

      <Callout variant="tip">
        Your join code is always visible at the top of the Team Dashboard — click the copy icon
        to copy it to your clipboard instantly.
      </Callout>

      <H2 id="joining-a-team">Joining a Team</H2>
      <DocsProse>
        Ask any team member for the team&apos;s join code. On the Team Dashboard, click{" "}
        <strong>Join a Team</strong>, paste the join code, and confirm. You will be added to the
        team immediately.
      </DocsProse>

      <Callout variant="warning" title="Team membership locks after first submission">
        Once your team has made its first accepted submission, no new members can join and no
        existing members can leave.
      </Callout>

      <H2 id="managing-members">Managing Members</H2>
      <DocsProse>
        Team leaders can remove members from the Members table on the Team Dashboard. Removed
        members lose access to the team&apos;s submission history but may join a different team
        if the rules allow it.
      </DocsProse>

      <DocsDivider />
    </>
  );
}
