import { SubmitForm } from "@/components/submit/submit-form";
import { SubmissionBanner } from "@/components/submit/submission-banner";

export default function SubmitPage() {
  return (
    <div className="flex-1 flex flex-col items-center gap-5 w-full">
      <SubmissionBanner />
      <SubmitForm />
    </div>
  );
}
