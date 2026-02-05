import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

async function UserDetails() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/auth/login");
  }

  return (
    <pre className="text-xs font-mono p-3 rounded border max-h-32 overflow-auto">
      {JSON.stringify(user, null, 2)}
    </pre>
  );
}

export default async function ProfilePage() {
  return <div className="flex-1 w-full flex flex-col gap-12">profile page</div>;
}
