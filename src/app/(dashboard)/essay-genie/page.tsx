import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import getUserServer from "@/utils/get-user-server";
import { getUserPiqsForClientAction } from "@/lib/actions/essay-genie/get-user-piqs";
import EssayGenieClient from "./essay-genie-client";

export default async function EssayGeniePage() {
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

  // Transform user data to match expected types
  const transformedUser = {
    id: userData.id,
    email: userData.email,
    firstName: userData.firstName ?? undefined,
    lastName: userData.lastName ?? undefined,
    name: userData.name ?? undefined,
    isActive: userData.stripeSubscriptionStatus === "active",
  };

  // Fetch user's PIQs server-side for better performance
  const userPiqsResult = await getUserPiqsForClientAction(userData.id);
  const initialPiqs = userPiqsResult.data || [];

  return <EssayGenieClient user={transformedUser} initialPiqs={initialPiqs} />;
}
