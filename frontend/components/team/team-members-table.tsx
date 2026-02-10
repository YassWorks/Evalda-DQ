"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

interface Member {
  id: string;
  email: string;
  created_at: string;
}

interface TeamMembersTableProps {
  members: Member[];
  currentUserId: string;
  creatorId: string;
}

export function TeamMembersTable({
  members,
  currentUserId,
  creatorId,
}: TeamMembersTableProps) {
  const [isKicking, setIsKicking] = useState<string | null>(null);
  const supabase = createClient();

  const handleKickMember = async (memberId: string) => {
    setIsKicking(memberId);
    try {
      const { error } = await supabase.rpc("kick_member", {
        member_id: memberId,
      });

      if (error) throw error;

      toast.success("Member kicked successfully");
      window.location.reload();
    } catch (error) {
      console.error("Error kicking member:", error);
      toast.error("Failed to kick member");
    } finally {
      setIsKicking(null);
    }
  };

  const isCurrentUserLeader = currentUserId === creatorId;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team Members</CardTitle>
        <CardDescription>All members currently on your team</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Joined</TableHead>
              {isCurrentUserLeader && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => (
              <TableRow key={member.id}>
                <TableCell className="font-medium">
                  {member.email}
                  {member.id === currentUserId && (
                    <Badge variant="secondary" className="ml-2">
                      You
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  {member.id === creatorId ? (
                    <Badge>Leader</Badge>
                  ) : (
                    <Badge variant="outline">Member</Badge>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {new Date(member.created_at).toLocaleDateString()}
                </TableCell>
                {isCurrentUserLeader && (
                  <TableCell>
                    {member.id === currentUserId ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <Button
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => handleKickMember(member.id)}
                        disabled={isKicking === member.id}
                      >
                        {isKicking === member.id ? "Kicking..." : "Kick"}
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
