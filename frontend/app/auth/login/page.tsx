import { LoginForm } from "@/components/login-form";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";
import { AuthGuard } from "@/components/auth/auth-guard";

export default function Page() {
  return (
    <AuthGuard>
      <AuthPageWrapper>
        <LoginForm />
      </AuthPageWrapper>
    </AuthGuard>
  );
}
