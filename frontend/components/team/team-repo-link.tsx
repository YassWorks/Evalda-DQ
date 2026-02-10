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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { ExternalLink, Github, Loader2, Check } from "lucide-react";
import { toast } from "sonner";

interface TeamRepoLinkProps {
  teamId: string;
  currentRepoLink: string | null;
}

export function TeamRepoLink({ teamId, currentRepoLink }: TeamRepoLinkProps) {
  const [repoUrl, setRepoUrl] = useState(currentRepoLink || "");
  const [updatingRepo, setUpdatingRepo] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const isValidGithubUrl = (url: string): boolean => {
    const pattern =
      /^(https?:\/\/)?(www\.)?github\.com\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\/?$/;
    return pattern.test(url);
  };

  const normalizeUrl = (url: string) => {
    try {
      return new URL(url).href;
    } catch {
      return new URL(`https://${url}`).href;
    }
  };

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
      .eq("id", teamId);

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

  return (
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
                updatingRepo || repoUrl === (currentRepoLink || "")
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
        {currentRepoLink && (
          <Button variant="outline" className="w-full text-xs" asChild>
            <a
              href={normalizeUrl(currentRepoLink)}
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
  );
}
