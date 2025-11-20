"use client";

import Loader from "@/components/ui/loader";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { env } from "@/env";

export default function AffiliatePage() {
  const router = useRouter();

  useEffect(() => {
    const checkPromoteKitAndRedirect = () => {
      // Check if PromoteKit is loaded
      // adds cookie to the user's browser
      if (typeof window !== "undefined" && (window as any).promotekit) {
        // PromoteKit is loaded, redirect to sign-up
        router.push(env.NEXT_PUBLIC_MARKETING_URL);
        return;
      }

      // If PromoteKit is not loaded yet, check again after a short delay
      setTimeout(checkPromoteKitAndRedirect, 500);
    };

    // Start checking for PromoteKit
    checkPromoteKitAndRedirect();
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center h-screen">
      <Loader />
    </div>
  );
}
