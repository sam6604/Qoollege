import PreferencesForm from "./preferences-form";
import type { PreferencesData } from "@/types/preferences";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { Suspense } from "react";
import { getThemes } from "@/lib/actions/preferences/get-themes";
import { getSportsByGender } from "@/lib/actions/preferences/get-sports";

// Force dynamic rendering for authenticated pages
export const dynamic = "force-dynamic";

const fallbackData: PreferencesData = {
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

async function getPreferences(): Promise<PreferencesData> {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect to sign-in if no user session
  if (!userData) {
    redirect("/sign-in");
  }
  if (userData.stripeSubscriptionStatus !== "active") {
    redirect("/recommendations");
  }

  // Parse the preference JSON if it exists
  if (userData.preference) {
    try {
      const parsed = JSON.parse(userData.preference);
      // Ensure we return a properly structured object
      return {
        ...fallbackData,
        ...parsed,
        // Handle both 'demographic' and 'Demographic' keys for backwards compatibility
        demographic:
          parsed.demographic || parsed.Demographic || fallbackData.demographic,
      };
    } catch (error) {
      console.error("Error parsing preferences:", error);
      return fallbackData;
    }
  }

  // Return fallback data if no preferences exist
  return fallbackData;
}

function PreferencesLoading() {
  return (
    <main className="">
      <div className="z-10 pt-4 px-4 transition-all duration-200 ease-linear">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">Your Preferences</h1>
        </div>
      </div>
      <div className="px-4">
        <div className="animate-pulse space-y-4">
          <div className="h-10 bg-gray-200 rounded w-full" />
          <div className="h-64 bg-gray-200 rounded w-full" />
        </div>
      </div>
    </main>
  );
}

async function PreferencesContent() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);
  const preferences = await getPreferences();

  // Extract user roles
  const roles: string[] = userData?.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  const isLinked = roles.includes("LINKED");

  // Get user gender for athletics preferences - use real value from DB, no default
  const userGender = userData?.gender;
  console.log("userGender on preferences page in user dashboard", userGender);

  // Fetch themes and sports data server-side
  const themesResult = await getThemes();
  const sportsResult = await getSportsByGender(userGender ?? undefined);

  const themes = themesResult.success ? themesResult.data : [];
  const sports = sportsResult.success ? sportsResult.data : [];

  return (
    <main className="">
      <div className="z-10 pt-4 px-4 transition-all duration-200 ease-linear">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-4">
          <h1 className="text-2xl font-semibold">
            {isLinked ? "Student's Preferences" : "Your Preferences"}
          </h1>
        </div>
      </div>
      <div className="">
        <PreferencesForm
          initialPreferences={preferences}
          userGender={userGender ?? undefined}
          themes={themes.map(({ cip_codes, ...rest }) => ({
            ...rest,
            cip_codes: cip_codes.map(String),
          }))}
          sports={sports}
          isReadOnly={isLinked}
        />
      </div>
    </main>
  );
}

export default function PreferencesPage() {
  return (
    <Suspense fallback={<PreferencesLoading />}>
      <PreferencesContent />
    </Suspense>
  );
}