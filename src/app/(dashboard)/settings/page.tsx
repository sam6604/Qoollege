import SettingsContent from "@/components/settings/settings-content";
import { redirect } from "next/navigation";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";
import { Suspense } from "react";

export default async function SettingsPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Check if user is authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  return (
    <Suspense fallback={<div>Loading...</div>}>
      <SettingsContent userData={userData} />
    </Suspense>
  );
}
