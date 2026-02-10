"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Copy,
  ExternalLink,
  Github,
  History,
  Loader2,
  Check,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

interface Team {
  id: string;
  name: string;
  join_code: string;
  submissions_count: number;
  best_score: number;
  creator_id: string;
  github_repo_link: string | null;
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
  const [repoUrl, setRepoUrl] = useState(team?.github_repo_link || "");
  const [updatingRepo, setUpdatingRepo] = useState(false);
  const router = useRouter();

  if (!team) {
    return (
      <Alert>
        <AlertDescription>Team information not available</AlertDescription>
      </Alert>
    );
  }

  const handleUpdateRepo = async () => {
    if (repoUrl && !isValidGithubUrl(repoUrl)) {
      toast.error("Invalid GitHub URL", {
        description: "Please use the format: github.com/username/repo",
      });
      return;
    }

    setUpdatingRepo(true);
    setError("");
    const supabase = createClient();

    const { error: updateError } = await supabase
      .from("teams")
      .update({ github_repo_link: repoUrl })
      .eq("id", team.id);

    if (updateError) {
      setError("Failed to update repo link: " + updateError.message);
      toast.error("Failed to update", {
        description: updateError.message,
      });
    } else {
      toast.success("Repository link updated successfully");
      router.refresh();
    }
    setUpdatingRepo(false);
  };

  const isValidGithubUrl = (url: string): boolean => {
    const pattern =
      /^(https?:\/\/)?(www\.)?github\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\/?$/;
    return pattern.test(url);
  };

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

  const normalizeUrl = (url: string) => {
    try {
      return new URL(url).href;
    } catch {
      return new URL(`https://${url}`).href;
    }
  };

  return (
    <div className="space-y-6 relative">
      <div className="sticky top-4 z-20 flex justify-center w-full pointer-events-none mb-4 -mt-4">
        <Card className="flex items-center gap-3 px-4 py-1.5 shadow-lg bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 pointer-events-auto border-primary/20">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            Join Code
          </span>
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
                Are you sure you want to leave {team.name}? You'll need a join
                code to rejoin.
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
              <Button
                variant="destructive"
                onClick={handleLeaveTeam}
                disabled={loading}
              >
                {loading ? "Leaving..." : "Leave Team"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
              Total Submissions:
            </span>
            <span className="text-xl font-bold">{team.submissions_count}</span>
          </div>
        </Card>

        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
              Best Score:
            </span>
            <span className="text-xl font-bold">
              {team.best_score.toFixed(2)}
            </span>
          </div>
        </Card>

        <Card className="flex items-center px-4 py-3">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
              Team Members:
            </span>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Repo Link - 1/3 */}
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Github className="h-4 w-4" />
              Repository
            </CardTitle>
            <CardDescription className="text-xs">
              Link your team's GitHub repository
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="repo-url" className="text-xs">
                GitHub Repo URL
              </Label>
              <div className="flex gap-2">
                <Input
                  id="repo-url"
                  placeholder="https://github.com/..."
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  className="text-sm"
                />
                <Button
                  size="icon"
                  onClick={handleUpdateRepo}
                  disabled={
                    updatingRepo || repoUrl === (team.github_repo_link || "")
                  }
                >
                  {updatingRepo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
            {team.github_repo_link && (
              <Button variant="outline" className="w-full text-xs" asChild>
                <a
                  href={normalizeUrl(team.github_repo_link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2"
                >
                  View Repository <ExternalLink className="h-3 w-3" />
                </a>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Submissions History - 2/3 */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-xl flex items-center gap-2">
              <History className="h-5 w-5" />
              Submissions History
            </CardTitle>
            <CardDescription>
              Track your team's submission progress
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/50 text-muted-foreground font-medium">
              <History className="h-8 w-8 mb-2 opacity-20" />
              <p>No submissions recorded yet</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
