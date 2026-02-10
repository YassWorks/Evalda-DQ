import { UpdatePasswordForm } from "@/components/update-password-form";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";

export default function Page() {
  return (
    <AuthPageWrapper>
      <UpdatePasswordForm />
    </AuthPageWrapper>
  );
}
