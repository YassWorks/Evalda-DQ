"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

export function TeamRedirectNotifier() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const from = searchParams.get("from");
    if (from === "submit") {
      toast.info("You need to join a team before submitting solutions.");
    }
  }, [searchParams]);

  return null;
}
