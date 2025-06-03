import SettingsContent from "@/components/settings/settings-content";
import { fetchWithAuth } from "@/lib/api";
import { auth } from "@/auth";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Error display component
function ErrorMessage({ message, showRetry = true }: { message: string; showRetry?: boolean }) {
  return (
    <div className="flex justify-center items-center h-screen">
      <div className="max-w-md w-full">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription className="space-y-4">
            <p>{message}</p>
            {showRetry && (
              <div className="flex justify-center">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/settings">
                    <RefreshCw className="h-3 w-3 mr-1" />
                    Try Again
                  </Link>
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}

export default async function SettingsPage() {
  let userData = null;
  const session = await auth();
  const token = session?.backendToken;
  try {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
      { method: "GET" },
      token
    );

    if (!response.ok) {
      const status = response.status;
      
      // Handle specific status codes with user-friendly messages
      switch (status) {
        case 401:
          redirect("/sign-in");
          break;
        case 403:
          return (
            <ErrorMessage 
              message="You don't have permission to access your settings. Please contact support if you believe this is an error."
              showRetry={false}
            />
          );
        case 404:
          return (
            <ErrorMessage 
              message="We couldn't find your account information. Please try signing in again or contact support for assistance."
            />
          );
        case 429:
          return (
            <ErrorMessage 
              message="Too many requests. Please wait a moment before trying again."
            />
          );
        case 500:
          return (
            <ErrorMessage 
              message="Our server encountered an error while loading your settings. Please try again or contact support if the problem persists."
            />
          );
        case 502:
        case 503:
        case 504:
          return (
            <ErrorMessage 
              message="We're experiencing technical difficulties. Please try again in a few minutes."
            />
          );
        default:
          return (
            <ErrorMessage 
              message="Unable to load your settings. Please try again or contact support if the problem persists."
            />
          );
      }
    }

    userData = await response.json();
  } catch (error) {
    console.error("Error fetching user data:", error);
    
    // Handle different types of errors
    if (error instanceof TypeError && error.message.includes("fetch")) {
      return (
        <ErrorMessage 
          message="We're having trouble connecting to our servers. Please check your internet connection and try again."
        />
      );
    }
    
    // Generic error fallback
    return (
      <ErrorMessage 
        message="Something went wrong while loading your settings. Please try again later or contact support."
      />
    );
  }

  // Handle loading or error gracefully (keeping your existing fallback)
  if (!userData) {
    return (
      <div className="flex justify-center items-center h-screen">
        Something went wrong. Please try again later or contact support.
      </div>
    );
  }

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SettingsContent userData={userData} />
    </Suspense>
  );
}