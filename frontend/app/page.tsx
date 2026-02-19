import { AppNav } from "@/components/layout/app-nav";
import { HeroSection } from "@/components/landing/hero-section";
import { StatsStrip } from "@/components/landing/stats-strip";
import { FeatureCards } from "@/components/landing/feature-cards";
import { PhaseTimeline } from "@/components/landing/phase-timeline";
import { CTASection } from "@/components/landing/cta-section";

export default function Home() {
  return (
    <main className="flex-1 w-full flex flex-col items-center min-h-screen">
      <AppNav showHomeLink={false} />
      <HeroSection />
      <StatsStrip />
      <FeatureCards />
      <PhaseTimeline />
      <CTASection />
    </main>
  );
}
