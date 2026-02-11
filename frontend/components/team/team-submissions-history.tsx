import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { History } from "lucide-react";

export function TeamSubmissionsHistory() {
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <History className="h-5 w-5" />
          Submissions History
        </CardTitle>
        <CardDescription>
          Track your team&apos;s submission progress
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[200px] flex flex-col items-center justify-center border-2 border-dashed rounded-lg bg-muted/50 text-muted-foreground font-medium">
          <History className="h-8 w-8 mb-2 opacity-20" />
          <p>No submissions recorded yet</p>
        </div>
      </CardContent>
    </Card>
  );
}
