import { fetchWithAuth } from "@/lib/api";
import PreferencesForm from "./preferences-form";
import type { PreferencesData } from "@/types/preferences";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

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
    budget: 50000,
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
    professional: [],
    general: [],
  },
};

async function getPreferences(): Promise<PreferencesData> {
  try {
    const session = await auth();
    if (!session) {
      redirect("/sign-in");
    }
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preferences`,
      {
        method: "GET",
      },
      session.backendToken
    );

    if (!response.ok) {
      throw new Error("Failed to fetch preferences");
    }

    return response.json();
  } catch (error) {
    console.error("Error fetching preferences:", error);
    // Return empty preferences if fetch fails
    return fallbackData;
  }
}

export default async function PreferencesPage() {
  const preferences = await getPreferences();
  const prefs =
    // @ts-ignore

    preferences === "string" ||
    preferences === null ||
    preferences === undefined
      ? fallbackData
      : // @ts-ignore
        JSON.parse(preferences);
  console.log(preferences);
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
