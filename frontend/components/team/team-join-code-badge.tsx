import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

interface TeamJoinCodeBadgeProps {
  joinCode: string;
}

export function TeamJoinCodeBadge({ joinCode }: TeamJoinCodeBadgeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyJoinCode = async () => {
    await navigator.clipboard.writeText(joinCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="sticky top-4 z-20 flex justify-center w-full pointer-events-none mb-4 -mt-4">
      <Card className="flex items-center gap-3 px-4 py-1.5 shadow-lg bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 pointer-events-auto border-primary/20">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          Join Code
        </span>
        <code className="text-sm font-mono font-bold px-2 py-0.5 rounded bg-muted">
          {joinCode}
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
  );
}
