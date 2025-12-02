"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { AlertTriangle, X, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import {
  type ExtendedSession,
  isImpersonatedSession,
  getErrorMessage,
} from "@/types/better-auth";

export function ImpersonationBar() {
  const [isImpersonating, setIsImpersonating] = useState(false);
  const [impersonatedUserEmail, setImpersonatedUserEmail] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStopping, setIsStopping] = useState(false);

  useEffect(() => {
    const checkImpersonation = async () => {
      try {
        const session = await authClient.getSession();
        
        if (session.data?.session) {
          // Type-safe check for impersonation using the extended session type
          const sessionData = session.data.session as ExtendedSession;
          if (isImpersonatedSession(sessionData)) {
            setIsImpersonating(true);
            setImpersonatedUserEmail(session.data.user?.email || null);
          }
        }
      } catch (error: unknown) {
        console.error("Failed to check impersonation status:", error);
        // Silently fail for initial load - user may not be logged in
        // We don't show toast here since it's a background check
      } finally {
        setIsLoading(false);
      }
    };

    checkImpersonation();
  }, []);

  const handleStopImpersonating = async () => {
    setIsStopping(true);
    try {
      const result = await authClient.admin.stopImpersonating();

      if (result.error) {
        toast.error(result.error.message || "Failed to stop impersonating");
        return;
      }

      toast.success("Stopped impersonating user");
      // Redirect to admin management page
      window.location.href = "/admin/admin-management";
    } catch (error: unknown) {
      toast.error(getErrorMessage(error) || "Failed to stop impersonating");
    } finally {
      setIsStopping(false);
    }
  };

  // Don't render anything while loading or if not impersonating
  if (isLoading || !isImpersonating) {
    return null;
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] bg-amber-500 text-amber-950">
      <div className="container mx-auto px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          <span className="text-sm font-medium">
            You are currently impersonating{" "}
            <span className="font-bold">{impersonatedUserEmail}</span>
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleStopImpersonating}
          disabled={isStopping}
          className="bg-amber-600 border-amber-700 text-white hover:bg-amber-700 hover:text-white"
        >
          {isStopping ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Stopping...
            </>
          ) : (
            <>
              <X className="h-4 w-4 mr-2" />
              Stop Impersonating
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

