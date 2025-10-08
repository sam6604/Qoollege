import RoleSelection from "@/components/parent-linking/role-selection";
import { redirect } from "next/navigation";
import getUserServer from "@/utils/get-user-server";
import RoleSelectionHeader from "./role-selection-header";
import { headers } from "next/headers";

export default async function RoleSelectionPage() {
  const userData = await getUserServer(await headers());

  if (!userData?.email) {
    redirect("/sign-in");
  }

  // Handle roles - convert single role object to array if needed
  const roles = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
      : [userData.roles]
    : [];

  return (
    <div className="min-h-screen w-full bg-background">
      {/* Header */}
      <RoleSelectionHeader user={userData} roles={roles} />

      {/* Main Content */}
      <main className="pt-10 w-full flex justify-center items-center bg-muted/30">
        <div className="w-full px-4">
          <RoleSelection />
        </div>
      </main>
    </div>
  );
}
