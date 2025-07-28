"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface SessionLoaderProps {
  children: React.ReactNode;
  fallbackUrl?: string;
}

export function SessionLoader({
  children,
  fallbackUrl = "/sign-in",
}: SessionLoaderProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 3;

  useEffect(() => {
    if (status === "unauthenticated" && retryCount < maxRetries) {
      // Wait a bit and retry to handle timing issues
      const timer = setTimeout(
        () => {
          setRetryCount((prev) => prev + 1);
        },
        1000 * (retryCount + 1)
      ); // Exponential backoff: 1s, 2s, 3s

      return () => clearTimeout(timer);
    } else if (status === "unauthenticated" && retryCount >= maxRetries) {
      // After retries, redirect to sign-in
      router.push(fallbackUrl);
    }
  }, [status, retryCount, router, fallbackUrl, maxRetries]);

  // Show loading state while session is being hydrated or during retries
  if (
    status === "loading" ||
    (status === "unauthenticated" && retryCount < maxRetries)
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardContent className="p-8">
            <div className="flex items-center justify-center mb-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
            <p className="text-center text-muted-foreground">
              {retryCount > 0 ? "Verifying session..." : "Loading..."}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // If authenticated, render children
  if (status === "authenticated") {
    return <>{children}</>;
  }

  // Fallback - this shouldn't normally be reached due to the useEffect redirect
  return null;
}
