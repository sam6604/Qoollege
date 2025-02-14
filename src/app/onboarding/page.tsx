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
    <SidebarProvider sidebarWidth="22rem">
      <OnboardingClient user={session.user} />
    </SidebarProvider>
  )
}

