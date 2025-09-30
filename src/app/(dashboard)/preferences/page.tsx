import { fetchWithAuth } from "@/lib/api";
import PreferencesForm from "./preferences-form";
import type { PreferencesData } from "@/types/preferences";
import { auth } from "@/old-next-auth";
import { redirect } from "next/navigation";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

// Import the tryCatch utility
import { tryCatch } from "@/lib/try-catch";

const fallbackData = {
  geography: {
    state: [],
    urbanRural: "",
    localAmenities: [],
    campusSize: "",
    campusSetting: "",
    schoolSize: "",
    schoolType: "",
  },
  academics: {
    major: [],
  },
  financialData: {
    budget: null,
    scholarships: false,
  },
  campusFacilities: {
    dormFacilities: false,
    cafeteria: false,
    library: false,
    commuteServices: false,
    labfacilities: [],
  },
  demographic: {
    genderParticipation: "",
  },
  athletics: {
    collegiate: [],
  },
  is_rigor: false,
};

// Error display component
function ErrorMessage({ message }: { message: string }) {
  return (
    <main className="">
      <div className="z-10 pt-4 px-4 transition-all duration-200 ease-linear">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Your Preferences</h1>
        </div>
      </div>
      <div className="px-4">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error Loading Preferences</AlertTitle>
          <AlertDescription className="flex items-center justify-between">
            <span>{message}</span>
            <Button variant="outline" size="sm" asChild className="ml-4">
              <Link href="/preferences">
                <RefreshCw className="h-3 w-3 mr-1" />
                Try Again
              </Link>
            </Button>
          </AlertDescription>
        </Alert>

        {/* Still show the form with fallback data */}
        <div className="mt-6">
          <PreferencesForm initialPreferences={fallbackData} />
        </div>
      </div>
    </main>
  );
}

// Replace the getPreferences function with this updated version:
async function getPreferences(): Promise<{
  data: PreferencesData | null;
  error: string | null;
}> {
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
  }

  if (!session.backendToken) {
    return {
      data: null,
      error: "Your session is invalid or expired. Please sign in again.",
    };
  }

  const { data, error } = await tryCatch(
    fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preferences`,
      {
        method: "GET",
      },
      session.backendToken
    )
  );

  if (error || !data) {
    console.error("Error fetching preferences:", error);

    // Handle network errors
    if (error && error.message && error.message.includes("fetch")) {
      return {
        data: null,
        error:
          "Unable to connect to our servers. Please check your internet connection and try again.",
      };
    }

    return {
      data: null,
      error:
        "Unable to load your preferences. Please try again or contact support if the problem persists.",
    };
  }

  // Check response status
  if (!data.ok) {
    const status = data.status;

    switch (status) {
      case 401:
        redirect("/sign-in");
        break;
      case 403:
        return {
          data: null,
          error: "You don't have permission to access your preferences.",
        };
      case 404:
        return {
          data: null,
          error:
            "Your preferences could not be found. You can set them up using the form below.",
        };
      case 429:
        return {
          data: null,
          error: "Too many requests. Please wait a moment before trying again.",
        };
      case 500:
        return {
          data: null,
          error:
            "Our server encountered an error while loading your preferences. Please try again.",
        };
      case 502:
      case 503:
      case 504:
        return {
          data: null,
          error:
            "We're experiencing technical difficulties. Please try again in a few minutes.",
        };
      default:
        return {
          data: null,
          error: "Unable to load your preferences. Please try again.",
        };
    }
  }

  try {
    const responseData = await data.json();
    return { data: responseData, error: null };
  } catch (error) {
    console.error("Error parsing preferences:", error);
    return {
      data: null,
      error: "We received invalid data from our servers. Please try again.",
    };
  }
}

// Update the PreferencesPage component to handle the data correctly:
export default async function PreferencesPage() {
  const { data: preferences, error } = await getPreferences();

  // If there's an error, show error message but still allow form usage
  if (error) {
    return <ErrorMessage message={error} />;
  }

  let prefs;
  if (preferences === null || preferences === undefined) {
    prefs = fallbackData;
  } else {
    try {
      // @ts-ignore
      prefs = JSON.parse(preferences);
    } catch (error) {
      prefs = fallbackData;
    }
    // prefs = JSON.parse(preferences);
  }

  return (
    <main className="">
      <div className="z-10 pt-4 px-4 transition-all duration-200 ease-linear">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Your Preferences</h1>
        </div>
      </div>
      <div className="">
        <PreferencesForm initialPreferences={prefs} />
      </div>
    </main>
  );
}
