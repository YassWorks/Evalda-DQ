"use client";

const SYMBOLS = [
  { char: "Σ", top: "12%", left: "8%",  size: "text-3xl", delay: "0s",   duration: "20s" },
  { char: "∇", top: "22%", left: "85%", size: "text-2xl", delay: "3s",   duration: "18s" },
  { char: "λ", top: "60%", left: "5%",  size: "text-2xl", delay: "7s",   duration: "22s" },
  { char: "σ", top: "15%", left: "72%", size: "text-xl",  delay: "11s",  duration: "19s" },
  { char: "∂", top: "55%", left: "90%", size: "text-3xl", delay: "5s",   duration: "21s" },
  { char: "α", top: "70%", left: "15%", size: "text-xl",  delay: "14s",  duration: "17s" },
  { char: "θ", top: "35%", left: "92%", size: "text-xl",  delay: "9s",   duration: "23s" },
  { char: "∫", top: "45%", left: "3%",  size: "text-4xl", delay: "2s",   duration: "20s" },
  { char: "π", top: "75%", left: "80%", size: "text-2xl", delay: "16s",  duration: "18s" },
  { char: "Δ", top: "8%",  left: "45%", size: "text-xl",  delay: "12s",  duration: "24s" },
];

export function MathSymbols() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {SYMBOLS.map((s, i) => (
        <span
          key={i}
          className={`math-symbol ${s.size} text-evalda-teal/[0.12] dark:text-evalda-teal/[0.08] font-serif select-none`}
          style={{
            top: s.top,
            left: s.left,
            animationDelay: s.delay,
            animationDuration: s.duration,
          }}
        >
          {s.char}
        </span>
      ))}
    </div>
  );
}
