import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OnboardingClient from "./onboarding-client";
import { SidebarProvider } from "@/components/ui/sidebar";
import { fetchWithAuth } from "@/lib/api";
import { User } from "@/types/user";

export default async function OnboardingPage() {
  const session = await auth();

  if (!session) {
    redirect("/sign-in");
  }

  const response = await fetchWithAuth(
    // `https://webhook.site/0c75b8f1-b8d7-4b58-a9aa-706d3616eb64`,
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
    {
      method: "GET",
    },
    session.backendToken
  );

  if (!response.ok) {
    redirect("/sign-in");
  }
  const basicDetails = await response.json();

  if (
    basicDetails.state === "completed"
    // basicDetails.is_superuser ||
    // session.user.roles.includes("STAFF")
  ) {
    redirect("/");
  }
  // TODO: send result to onboarding client, set up a zustand store for the state, fetch the data from the store in the individual step components.

  // no need to separately fetch data for basic-info. it's already in the user object.

  // each component will then send an API request to the server to save the data, and also update the state in the store.

  // when each component loads, it will pull data from the store, and simultaneously send a request to the server to fetch the latest data.

  // if(result.state === null || result.state === "" || result.state === "basic-info") {
  // {

  // }

  return (
    <SidebarProvider sidebarWidth="20rem" className="p-0">
      {/* <OnboardingClient user={{
        access_token: "test",
        firstName: "John", 
        lastName: "Doe",
        email: "john.doe@example.com",
        sub: "1234567890",
        id: "1234567890",
        name: "John Doe",
      token_type: "Bearer",
      }} /> */}
      <OnboardingClient user={session.user} basicDetails={basicDetails} />
    </SidebarProvider>
  );
}
