import { LoginForm } from "@/components/login-form";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";

export default function Page() {
  return (
    <AuthPageWrapper>
      <LoginForm />
    </AuthPageWrapper>
  );
}
