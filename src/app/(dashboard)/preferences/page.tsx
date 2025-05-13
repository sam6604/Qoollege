import { fetchWithAuth } from "@/lib/api";
import PreferencesForm from "./preferences-form";
import type { PreferencesData } from "@/types/preferences";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

// Import the tryCatch utility
import { tryCatch } from "@/lib/try-catch";

const fallbackData = {
  geography: {
    state: "",
    urbanRural: "",
    localAmenities: [],
    campusSize: "",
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
};

// Replace the getPreferences function with this updated version:
async function getPreferences(): Promise<PreferencesData> {
  const session = await auth();
  if (!session) {
    redirect("/sign-in");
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
    // Return empty preferences if fetch fails
    return fallbackData;
  }

  try {
    const responseData = await data.json();
    return responseData;
  } catch (error) {
    console.error("Error parsing preferences:", error);
    return fallbackData;
  }
}

// Update the PreferencesPage component to handle the data correctly:
export default async function PreferencesPage() {
  const preferences = await getPreferences();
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
    <main className="container mx-auto mt-4">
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
