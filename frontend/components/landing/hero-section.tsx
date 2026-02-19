import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight, BookOpen } from "lucide-react";
import { MathSymbols } from "./math-symbols";

export function HeroSection() {
  return (
    <section className="relative w-full flex flex-col items-center justify-center px-5 pt-24 pb-20 sm:pt-32 sm:pb-28 overflow-hidden">
      {/* Animated perspective grid bg */}
      <div className="perspective-grid" />

      {/* Floating math symbols */}
      <MathSymbols />

      {/* Content */}
      <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
        {/* Pill badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-evalda-teal/30 bg-evalda-teal/5 px-4 py-1.5 text-xs font-medium text-evalda-teal">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-evalda-teal opacity-40" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-evalda-teal" />
          </span>
          DataQuest Hackathon
        </div>

        {/* Headline */}
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.1]">
          Train. Submit.{" "}
          <span className="text-gradient-teal">Compete.</span>
        </h1>

        {/* Subheadline */}
        <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
          Build a machine learning model, submit it to the automated judge, and
          climb the leaderboard — all in 10 hours.
        </p>

        {/* CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button asChild size="lg" className="bg-evalda-teal hover:bg-evalda-teal/90 text-evalda-navy font-semibold px-6">
            <Link href="/auth/sign-up">
              Get Started
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="px-6">
            <Link href="/docs">
              <BookOpen className="mr-2 h-4 w-4" />
              Read the Docs
            </Link>
          </Button>
        </div>
      </div>

      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
}
