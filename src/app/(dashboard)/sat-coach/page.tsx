import { auth } from "@/old-next-auth";
import { redirect } from "next/navigation";
import SATCoachClient from "./sat-coach-client";

export default async function SATCoachPage() {
  const session = await auth();

  // Check if user is authenticated
  if (!session) {
    redirect("/sign-in");
  }

  // Check if user has active subscription
  if (!session.user.isActive) {
    redirect("/");
  }

  return <SATCoachClient user={session.user} />;
}
