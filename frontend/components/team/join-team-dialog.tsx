"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";


export function JoinTeamDialog() {
  const [open, setOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleJoin = async () => {
    if (!joinCode.trim()) {
      setError("Join code is required");
      return;
    }

    setLoading(true);
    setError("");

    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("You must be logged in to join a team");
      setLoading(false);
      return;
    }

    const { error: joinError } = await supabase.rpc("join_team", {
      code: joinCode,
    });

    if (joinError) {
      let message = "Failed to join team: " + joinError.message;
      if (joinError.message.includes("Invalid join code")) {
        message = "Invalid join code";
      } else if (joinError.message.includes("Team is full")) {
        message = "This team is already full (max 4 members)";
      }
      setError(message);
      setLoading(false);
      return;
    }

    setLoading(false);
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          Join Team
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join a Team</DialogTitle>
          <DialogDescription>
            Enter the join code provided by your team to become a member.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="rounded-md bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 p-3">
            <p className="text-sm text-blue-900 dark:text-blue-100 font-medium">
              ℹ️ Team Commitment
            </p>
            <p className="text-xs text-blue-800 dark:text-blue-200 mt-1">
              Once you join, you cannot switch to another team during this competition.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="join-code">Join Code</Label>
            <Input
              id="join-code"
              placeholder="Enter join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              disabled={loading}
              className="uppercase"
            />
            {error && (
              <p className="text-sm font-medium text-destructive mt-1">{error}</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleJoin} disabled={loading}>
            {loading ? "Joining..." : "Join Team"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
