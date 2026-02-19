import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export function LeaderboardSkeleton() {
  return (
    <div className="w-full space-y-6">
      {/* Status bar skeleton */}
      <Card className="w-full p-4 flex items-center justify-between">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-6 w-24" />
      </Card>

      {/* Podium skeleton */}
      <div className="w-full max-w-md mx-auto">
        <div className="flex items-end gap-3 px-2">
          {/* 2nd */}
          <div className="flex flex-col items-center flex-1 mt-4">
            <Skeleton className="w-14 h-14 rounded-full" />
            <Skeleton className="h-3 w-16 mt-2" />
            <Skeleton className="h-24 w-full rounded-t-lg mt-2" />
          </div>
          {/* 1st */}
          <div className="flex flex-col items-center flex-1 -mt-4">
            <Skeleton className="w-18 h-18 rounded-full" />
            <Skeleton className="h-4 w-20 mt-2" />
            <Skeleton className="h-36 w-full rounded-t-lg mt-2" />
          </div>
          {/* 3rd */}
          <div className="flex flex-col items-center flex-1 mt-8">
            <Skeleton className="w-14 h-14 rounded-full" />
            <Skeleton className="h-3 w-16 mt-2" />
            <Skeleton className="h-20 w-full rounded-t-lg mt-2" />
          </div>
        </div>
      </div>

      {/* Table skeleton */}
      <div className="w-full rounded-lg border overflow-hidden">
        <div className="p-3 border-b">
          <div className="flex gap-4">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-20 ml-auto" />
          </div>
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="p-3 border-b last:border-b-0">
            <div className="flex items-center gap-4">
              <Skeleton className="h-5 w-8" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-16 ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
