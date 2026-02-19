import { Download, FileText, Box, BookOpen } from "lucide-react";
import Link from "next/link";

// TODO: Replace FILE_ID with the actual Google Drive file ID once available
const DATASET_DOWNLOAD_URL =
  "https://drive.google.com/uc?export=download&id=FILE_ID";

// TODO: Update this when the final zip size is known
const DATASET_SIZE = "~XX MB";

const FILES = [
  {
    name: "solution.py",
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden>
        <path
          fill="#3776AB"
          d="M12 0C5.956 0 6.344 2.592 6.344 2.592l.007 2.685h5.752v.806H4.26S0 5.616 0 11.756c0 6.139 3.716 5.922 3.716 5.922h2.218v-2.851s-.12-3.716 3.656-3.716h6.293s3.54.057 3.54-3.422V3.266S19.922 0 12 0zm-3.5 1.887a1.14 1.14 0 1 1 0 2.28 1.14 1.14 0 0 1 0-2.28z"
        />
        <path
          fill="#FFD43B"
          d="M12 24c6.044 0 5.656-2.592 5.656-2.592l-.007-2.685h-5.752v-.806h7.843S24 18.384 24 12.244c0-6.139-3.716-5.922-3.716-5.922h-2.218v2.851s.12 3.716-3.656 3.716H8.117s-3.54-.057-3.54 3.422v4.423S4.078 24 12 24zm3.5-1.887a1.14 1.14 0 1 1 0-2.28 1.14 1.14 0 0 1 0 2.28z"
        />
      </svg>
    ),
  },
  {
    name: "model.*",
    icon: <Box className="h-4 w-4 shrink-0 text-violet-500" />,
  },
  {
    name: "requirements.txt",
    icon: <FileText className="h-4 w-4 shrink-0 text-amber-500" />,
  },
];

export function SubmissionBanner() {
  return (
    <div className="w-full max-w-3xl rounded-lg border border-blue-200 bg-blue-50/60 dark:border-blue-500/20 dark:bg-blue-950/30 px-5 py-4 space-y-3">
      {/* Top row: reminder + docs link */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-sm font-medium text-blue-900 dark:text-blue-200">
          Your .zip must contain exactly 3 files:
        </p>
        <Link
          href="/docs#submission-format"
          className="inline-flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline underline-offset-4 shrink-0"
        >
          <BookOpen className="h-3 w-3" />
          Full format docs
        </Link>
      </div>

      {/* File pills */}
      <div className="flex flex-wrap gap-2">
        {FILES.map((f) => (
          <span
            key={f.name}
            className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 dark:border-blue-500/20 bg-white/70 dark:bg-blue-950/40 px-2.5 py-1 text-xs font-mono font-medium text-blue-900 dark:text-blue-200"
          >
            {f.icon}
            {f.name}
          </span>
        ))}
      </div>

      {/* Download row */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 border-t border-blue-200/60 dark:border-blue-500/10">
        <a
          href={DATASET_DOWNLOAD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white px-3 py-1.5 text-xs font-medium transition-colors"
        >
          <Download className="h-3.5 w-3.5" />
          Download dataset &amp; template
        </a>
        <span className="text-[11px] text-blue-600/70 dark:text-blue-400/60">
          ZIP · {DATASET_SIZE}
        </span>
      </div>
    </div>
  );
}
