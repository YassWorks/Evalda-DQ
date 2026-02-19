import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle } from "lucide-react";

export function NoTeamState() {
  return (
    <div className="flex flex-col items-center justify-center gap-8 py-12">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Team Dashboard</h1>
        <p className="text-muted-foreground">
          You&apos;re not assigned to a team yet.
        </p>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-2">
            <AlertTriangle className="h-8 w-8 text-muted-foreground" />
          </div>
          <CardTitle>No Team Assigned</CardTitle>
          <CardDescription>
            Teams are pre-assigned by the organizers based on your registration.
            If you believe this is an error, please contact the organizers.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground">
          Make sure you signed up with the same email you used during registration.
        </CardContent>
      </Card>
    </div>
  );
}
