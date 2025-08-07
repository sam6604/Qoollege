import { DashboardContent } from "../../../components/dashboard/dashboard-content";
import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await auth();
  if (!session || session.user.stripeSubscriptionStatus !== "active") {
    redirect("/");
  }

  return <DashboardContent />;
}
