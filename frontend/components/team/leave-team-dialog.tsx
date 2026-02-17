"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";

interface LeaveTeamDialogProps {
  teamName: string;
}

export function LeaveTeamDialog({ teamName }: LeaveTeamDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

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
    setOpen(false);
    router.refresh();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Leave Team</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Leave Team</DialogTitle>
          <DialogDescription>
            Are you sure you want to leave {teamName}?
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="rounded-md bg-destructive/10 border border-destructive/30 p-4">
            <p className="text-sm font-semibold text-destructive mb-2">
              🚨 Critical Warning
            </p>
            <ul className="text-xs space-y-1 text-destructive/90">
              <li>• You CANNOT join another team after leaving</li>
              <li>• This is a permanent decision for this competition</li>
              <li>• You can only work solo or create a new team</li>
            </ul>
          </div>
        </div>
        {error && <p className="text-sm font-medium text-destructive">{error}</p>}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleLeaveTeam}
            disabled={loading}
          >
            {loading ? "Leaving..." : "I Understand, Leave Team"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
