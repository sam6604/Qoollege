import SettingsContent from "@/components/settings/settings-content";
import { fetchWithAuth } from "@/lib/api";
import { auth } from "@/auth";
import { Suspense } from "react";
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
      throw new Error("Failed to fetch user data");
    }

    userData = await response.json();
  } catch (error) {
    console.error("Error fetching user data:", error);
  }

  // Handle loading or error gracefully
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
