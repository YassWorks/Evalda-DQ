import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SignUpSuccessCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl">Account created!</CardTitle>
        <CardDescription>You&apos;re all set</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Your account has been created and you&apos;ve been assigned to your team.
          You can now log in and start submitting.
        </p>
        <Button asChild className="w-full">
          <Link href="/auth/login">Go to Login</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
