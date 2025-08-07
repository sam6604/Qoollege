import { auth } from "@/auth";
import { redirect } from "next/navigation";
import LinkedAccountsClient from "./linked-accounts-client";

export default async function LinkedAccountsPage() {
  const session = await auth();

  // Check if user is authenticated
  if (!session) {
    redirect("/sign-in");
  }

  // Note: Linked accounts doesn't require subscription check as it's a basic feature
  // Users should be able to link accounts regardless of subscription status

  return <LinkedAccountsClient user={session.user} />;
}
