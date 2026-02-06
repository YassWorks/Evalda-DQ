"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/client";
import { Copy, ExternalLink } from "lucide-react";

interface Team {
  id: string;
  name: string;
  join_code: string;
  submissions_count: number;
  best_score: number;
  creator_id: string;
  github_repo_link: string;
  created_at: string;
}

interface Member {
  id: string;
  email: string;
  created_at: string;
}

interface TeamInfoProps {
  team: Team | null;
  members: Member[];
  currentUserId: string;
}

export function TeamInfo({ team, members, currentUserId }: TeamInfoProps) {
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  if (!team) {
    return (
      <Alert>
        <AlertDescription>Team information not available</AlertDescription>
      </Alert>
    );
  }

  const handleCopyJoinCode = async () => {
    await navigator.clipboard.writeText(team.join_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeaveTeam = async () => {
    setLoading(true);
    setError("");

    const supabase = createClient();

    const { error: leaveError } = await supabase.rpc("leave_team");

    if (leaveError) {
      setError("Failed to leave team: " + leaveError.message);
      setLoading(false);
      return;
    }

    setLoading(false);
    setLeaveDialogOpen(false);
    router.refresh();
  };

  return (
    <div className="space-y-6 relative">
      <div className="sticky top-0 z-20 flex justify-center w-full pointer-events-none mb-4 -mt-4">
        <Card className="flex items-center gap-3 px-4 py-1.5 shadow-lg bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 pointer-events-auto border-primary/20">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Join Code</span>
          <code className="text-sm font-mono font-bold px-2 py-0.5 rounded bg-muted">
            {team.join_code}
          </code>
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 hover:bg-primary/10"
              onClick={handleCopyJoinCode}
              title="Copy join code"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            {copied && (
              <span className="absolute -top-10 left-1/2 -translate-x-1/2 text-[10px] bg-green-600 text-white px-2 py-1 rounded shadow-sm animate-in fade-in slide-in-from-bottom-1">
                Copied!
              </span>
            )}
          </div>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{team.name}</h1>
          <p className="text-muted-foreground">Team Dashboard</p>
        </div>
        <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
          <DialogTrigger asChild>
            <Button>Leave Team</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Leave Team</DialogTitle>
              <DialogDescription>
                Are you sure you want to leave {team.name}? You'll need a join code to rejoin.
              </DialogDescription>
            </DialogHeader>
            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setLeaveDialogOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleLeaveTeam} disabled={loading}>
                {loading ? "Leaving..." : "Leave Team"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Total Submissions:</span>
            <span className="text-xl font-bold">{team.submissions_count}</span>
          </div>
        </Card>

        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Best Score:</span>
            <span className="text-xl font-bold">{team.best_score.toFixed(2)}</span>
          </div>
        </Card>

        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Team Members:</span>
            <span className="text-xl font-bold">{members.length}</span>
            {members.length >= 4 && (
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest ml-1">
                (Max)
              </span>
            )}
          </div>
        </Card>
      </div>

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
                    {member.id === team.creator_id ? (
                      <Badge>Creator</Badge>
                    ) : (
                      <Badge variant="outline">Member</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(member.created_at).toLocaleDateString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
