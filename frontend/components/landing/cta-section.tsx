import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function CTASection() {
  return (
    <section className="w-full max-w-5xl mx-auto px-5 py-16 sm:py-20">
      <div className="relative rounded-2xl border bg-gradient-to-br from-evalda-teal/5 via-transparent to-evalda-navy/5 p-8 sm:p-12 text-center overflow-hidden">
        {/* Subtle corner glow */}
        <div className="absolute -top-20 -right-20 w-60 h-60 bg-evalda-teal/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-evalda-teal/5 rounded-full blur-3xl" />

        <div className="relative z-10 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Ready to compete?
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto">
            Register with the email you used in the signup form.
            Your team is already waiting.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button asChild size="lg" className="bg-evalda-teal hover:bg-evalda-teal/90 text-evalda-navy font-semibold px-8">
              <Link href="/auth/sign-up">
                Sign Up Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost">
              <Link href="/leaderboard">
                View Leaderboard
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
