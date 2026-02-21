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
    question: "Where is my team? I don\u2019t see a way to create one.",
    answer:
      "Teams are pre-assigned based on the registration form you filled out before the hackathon. Just sign up on Evalda with the same email and you\u2019ll be placed in your team automatically. There\u2019s nothing to create or join.",
  },
  {
    question: "What exactly do I submit during Phase 1?",
    answer:
      "A .zip archive (under 50 MB) containing exactly 3 files at the root: solution.py (with your preprocess, load_model, and predict functions), your trained model file named model.* (e.g. model.pkl, model.pt), and a requirements.txt (required even if empty). No nested folders.",
  },
  {
    question: "Do rejected submissions count against my 20 attempts?",
    answer:
      "No. Only accepted submissions (ones that pass all checks and produce a score) consume an attempt. Rejections due to format errors, build failures, or runtime errors are free.",
  },
  {
    question: "How is the score calculated?",
    answer:
      "score = macro_f1 \u00d7 max(0.5, 1 \u2212 model_size_mb / 200) \u00d7 max(0.5, 1 \u2212 predict_duration_s / 10). Macro F1 is the unweighted average of per-class F1-scores across all 10 bundles. Size and latency penalties floor at 0.5, so they can\u2019t cut your score by more than half. Only your best accepted score appears on the leaderboard.",
  },
  {
    question: "Can I add Python packages not in the base image?",
    answer:
      "Yes. List them in your requirements.txt and they\u2019ll be installed before your code runs. You can add new packages but you cannot change the versions of pre-installed ones (numpy, pandas, scikit-learn, torch, tensorflow, etc.). See the Docs for the full list.",
  },
  {
    question: "Which function is timed for the latency metric?",
    answer:
      "Only predict() is timed. preprocess() and load_model() run before the clock starts, so heavy preprocessing or model loading won\u2019t affect your latency penalty.",
  },
  {
    question: "Why can\u2019t I see other team names on the leaderboard?",
    answer:
      "The leaderboard is anonymous by design. You can only see your own team\u2019s name \u2014 everyone else appears as a rank and score only.",
  },
  {
    question: "What happens during the last hour?",
    answer:
      "The leaderboard freezes. Scores are still recorded and your best submission still counts, but rankings won\u2019t update publicly until the competition ends. Keep submitting.",
  },
  {
    question: "What do I do in Phase 2?",
    answer:
      "Build an inference API and a small web app around your trained model, then paste your GitHub repo link on the Team Dashboard. Phase 2 is reviewed manually. Bonus points for MLOps additions, caching, and polished UI/UX.",
  },
  {
    question: "Can I view my team\u2019s past submissions?",
    answer:
      "Yes. Your full submission history with status, score breakdown (accuracy, size, latency, final score), and timestamps is on the Team Dashboard.",
  },
  {
    question: "My submission is stuck on \u2018Processing\u2019. What should I do?",
    answer:
      "Wait a couple of minutes \u2014 dependency installation can take time. If it\u2019s been more than 5 minutes, check your Submissions History for an error. If the issue persists, contact the organizers with your submission ID.",
  },
  {
    question: "I submitted the wrong file. Can I undo it?",
    answer:
      "Submissions can\u2019t be retracted. If it\u2019s accepted, it counts toward your 20 attempts (but only your best score matters). Double-check your archive before confirming.",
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
