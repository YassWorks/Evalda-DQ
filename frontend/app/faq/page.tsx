"use client";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const FAQS = [
  {
    question: "How do I create or join a team?",
    answer:
      "Navigate to the Team Dashboard from the navigation bar. If you don't have a team yet, you can create one by entering a team name, or join an existing one using a join code shared by a teammate.",
  },
  {
    question: "What file format is required for submissions?",
    answer:
      "Submissions must be a .zip archive under 50 MB containing a predictions.csv file. The CSV must have an id column and a label column that matches the test set IDs exactly. See the Docs page for full details.",
  },
  {
    question: "Do rejected submissions count against my attempt limit?",
    answer:
      "No. Only accepted submissions consume an attempt. If your submission is rejected due to a format error or validation failure, your attempt count remains unchanged.",
  },
  {
    question: "How is the final score calculated?",
    answer:
      "The score is a composite of prediction accuracy and inference latency. The exact weights are described on the Docs page. Your best accepted submission score is used on the leaderboard.",
  },
  {
    question: "Can I view past submissions?",
    answer:
      "Yes. Your team's full submission history, including status, score, and timestamps, is available on the Team Dashboard under Submissions History.",
  },
  {
    question: "Can I change my team after submitting?",
    answer:
      "No. Once your team has made its first submission, team membership is locked. Make sure all members have joined before submitting.",
  },
  {
    question: "What happens if I lose my team join code?",
    answer:
      "The join code is always visible at the top of your Team Dashboard. Any team member can copy it from there. If you've left the team, a team leader will need to share it with you again.",
  },
  {
    question: "My submission is stuck on 'Processing'. What should I do?",
    answer:
      "If a submission stays in the Processing state for more than a few minutes, try refreshing the page. If the issue persists, contact the organizers with your submission ID, which is visible in Submissions History.",
  },
  {
    question: "Can I use external datasets or pre-trained models?",
    answer:
      "Yes, unless explicitly restricted by the organizers for a specific round. Public datasets and pre-trained models are generally permitted. Check the Rules page and any announcements for restrictions.",
  },
  {
    question: "I submitted the wrong file. Can I retract it?",
    answer:
      "Submissions cannot be retracted once uploaded. If the file passes validation and is accepted, it will count against your attempt limit. Make sure you are submitting the correct archive before confirming.",
  },
];

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex w-full items-start justify-between gap-4 py-4 text-left group">
        <span className="text-sm font-medium leading-relaxed group-hover:text-foreground transition-colors">
          {question}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 mt-0.5",
            open && "rotate-180",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-4">
        <p className="text-sm text-muted-foreground leading-relaxed">
          {answer}
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function FaqPage() {
  return (
    <div className="flex justify-center">
      <div className="max-w-3xl space-y-10 w-full">
        <div className="space-y-3">
          <h1 className="text-3xl font-bold tracking-tight">FAQ</h1>
          <p className="text-muted-foreground text-m leading-relaxed">
            Answers to common questions about the platform and competition.
          </p>
        </div>

        <div className="rounded-lg border bg-muted/30 p-5 space-y-1">
          <p className="text-sm font-medium">Don&apos;t see your question?</p>
          <p className="text-sm text-muted-foreground">
            Check the{" "}
            <a
              href="/docs"
              className="text-foreground underline underline-offset-4"
            >
              documentation
            </a>{" "}
            or reach out to the organizers directly.
          </p>
        </div>

        <div className="divide-y">
          {FAQS.map((item) => (
            <FaqItem
              key={item.question}
              question={item.question}
              answer={item.answer}
            />
          ))}
        </div>

      </div>
    </div>
  );
}
