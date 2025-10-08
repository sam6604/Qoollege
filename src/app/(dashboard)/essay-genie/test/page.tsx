import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import getUserServer from "@/utils/get-user-server";
import TestServerActions from "../test-server-actions";

export default async function TestEssayGenieServerActionsPage() {
  const headersList = await headers();

  // Get user with Better Auth
  const userData = await getUserServer(headersList);

  // Check if user is authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  // Check if user has active subscription
  if (userData.stripeSubscriptionStatus !== "active") {
    redirect("/");
  }

  return <TestServerActions />;
}
