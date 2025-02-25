import { redirect } from "next/navigation"
import { auth } from "@/auth";
import OnboardingClient from "./onboarding-client"
import { SidebarProvider } from "@/components/ui/sidebar"

export default async function OnboardingPage() {
  const session = await auth()

  if (!session) {
    redirect("/sign-in")
  }

  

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
      <OnboardingClient user={session.user} />
    </SidebarProvider>
  )
}

