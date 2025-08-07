import { auth } from "@/auth";
import { redirect } from "next/navigation";
import LinkedAccountsClient from "./linked-accounts-client";

export default async function LinkedAccountsPage() {
  const session = await auth();

  // Check if user is authenticated
  if (!session || !session.user.isActive) {
    redirect("/");
  }

  return <LinkedAccountsClient user={session?.user} />;
}
