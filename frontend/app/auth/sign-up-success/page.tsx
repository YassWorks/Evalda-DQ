import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";
import { SignUpSuccessCard } from "@/components/auth/sign-up-success-card";

export default function Page() {
  return (
    <AuthPageWrapper>
      <SignUpSuccessCard />
    </AuthPageWrapper>
  );
}
