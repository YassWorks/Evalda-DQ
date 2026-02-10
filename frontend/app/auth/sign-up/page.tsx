import { SignUpForm } from "@/components/sign-up-form";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";

export default function Page() {
  return (
    <AuthPageWrapper>
      <SignUpForm />
    </AuthPageWrapper>
  );
}
