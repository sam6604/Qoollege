import { auth } from "@/auth";
import { redirect } from "next/navigation";
import EssayGenieClient from "./essay-genie-client";

export default async function EssayGeniePage() {
  const session = await auth();

  // Check if user is authenticated
  if (!session) {
    redirect("/sign-in");
  }

  // Check if user has active subscription (similar to recommendations page)
  if (session.user.stripeSubscriptionStatus !== "active") {
    redirect("/");
  }

  return <EssayGenieClient user={session.user} />;
}
