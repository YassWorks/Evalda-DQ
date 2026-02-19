"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  highlights?: number[];
}

export function CodeBlock({
  code,
  language = "text",
  filename,
  showLineNumbers = false,
  highlights = [],
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lines = code.trim().split("\n");

  return (
    <div className="group relative rounded-lg border bg-muted/40 my-5 overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/60 bg-muted/60">
        <div className="flex items-center gap-2">
          {filename ? (
            <span className="text-xs font-mono text-muted-foreground">{filename}</span>
          ) : (
            <span className="text-xs text-muted-foreground/60">{language}</span>
          )}
        </div>
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-1 px-2 py-0.5 rounded text-xs transition-all duration-150",
            copied
              ? "text-emerald-500"
              : "text-muted-foreground hover:text-foreground",
          )}
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>

      {/* Code content */}
      <div className="overflow-x-auto">
        <pre className="p-4 text-sm leading-relaxed">
          <code>
            {lines.map((line, i) => {
              const lineNumber = i + 1;
              const isHighlighted = highlights.includes(lineNumber);
              return (
                <div
                  key={i}
                  className={cn(
                    "relative",
                    isHighlighted && "bg-primary/8 rounded -mx-4 px-4 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5 before:bg-primary",
                  )}
                >
                  {showLineNumbers && (
                    <span className="select-none mr-4 text-muted-foreground/40 text-xs w-4 inline-block text-right">
                      {lineNumber}
                    </span>
                  )}
                  <span>{line || " "}</span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </div>
  );
}

export function InlineCode({ children }: { children: React.ReactNode }) {
  return (
    <code className="relative rounded bg-muted px-[0.35em] py-[0.15em] font-mono text-[0.875em] font-medium">
      {children}
    </code>
  );
}
