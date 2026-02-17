import { SignUpForm } from "@/components/sign-up-form";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";
import { AuthGuard } from "@/components/auth/auth-guard";

export default function Page() {
  return (
    <AuthGuard>
      <AuthPageWrapper>
        <SignUpForm />
      </AuthPageWrapper>
    </AuthGuard>
  );
}
