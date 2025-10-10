import { DashboardContent } from "../../../components/dashboard/dashboard-content";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

export default async function HomePage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    redirect("/sign-in");
  }

  // Pass user data to client component
  const user = {
    id: userData.id,
    firstName: userData.firstName,
    lastName: userData.lastName,
    email: userData.email,
    isPaid: userData.stripeSubscriptionStatus === "active",
  };

  return <DashboardContent user={user} />;
}
