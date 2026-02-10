import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";
import { AuthErrorCard } from "@/components/auth/auth-error-card";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>;
}) {
  return (
    <AuthPageWrapper>
      <AuthErrorCard searchParams={searchParams} />
    </AuthPageWrapper>
  );
}
