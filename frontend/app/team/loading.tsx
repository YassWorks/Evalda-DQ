export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center gap-8 py-12">
      <div className="text-center space-y-2">
        <div className="h-8 w-64 bg-muted animate-pulse rounded-md mx-auto" />
        <div className="h-4 w-96 bg-muted animate-pulse rounded-md mx-auto" />
      </div>

      <div className="grid md:grid-cols-2 gap-6 w-full max-w-3xl">
        <div className="h-48 bg-muted animate-pulse rounded-lg" />
        <div className="h-48 bg-muted animate-pulse rounded-lg" />
      </div>
    </div>
  );
}
