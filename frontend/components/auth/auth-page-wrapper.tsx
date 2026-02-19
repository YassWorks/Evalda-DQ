export function AuthPageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="page-content flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">{children}</div>
    </div>
  );
}
