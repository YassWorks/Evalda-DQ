import { cn } from "@/lib/utils";

interface Step {
  title: string;
  children: React.ReactNode;
}

interface StepListProps {
  steps: Step[];
  className?: string;
}

export function StepList({ steps, className }: StepListProps) {
  return (
    <ol className={cn("relative my-6 space-y-0", className)}>
      {steps.map((step, i) => (
        <li key={i} className="relative pl-12 pb-8 last:pb-0">
          {/* Connector line */}
          {i < steps.length - 1 && (
            <span className="absolute left-[15px] top-8 bottom-0 w-px bg-border" />
          )}
          {/* Step number bubble */}
          <span className="absolute left-0 top-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-background text-xs font-bold shrink-0 border-primary/30 text-primary">
            {i + 1}
          </span>
          <div className="space-y-2">
            <h4 className="font-semibold text-sm leading-relaxed pt-1">{step.title}</h4>
            <div className="text-sm text-muted-foreground leading-relaxed">
              {step.children}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
