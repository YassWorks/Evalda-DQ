"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthPageWrapper } from "@/components/auth/auth-page-wrapper";
import { AuthPageSkeleton } from "@/components/auth/auth-page-skeleton";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const [isChecking, setIsChecking] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        router.push("/");
      } else {
        setIsChecking(false);
      }
    };

    checkAuth();
  }, [router]);

  if (isChecking) {
    return (
      <AuthPageWrapper>
        <AuthPageSkeleton />
      </AuthPageWrapper>
    );
  }

  return <>{children}</>;
}
