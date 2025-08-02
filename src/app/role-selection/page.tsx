import RoleSelection from "@/components/parent-linking/role-selection";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import RoleSelectionHeader from "./role-selection-header";

export default async function RoleSelectionPage() {
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  if (
    session.user.roles.includes("PARENT") ||
    session.user.roles.includes("STUDENT")
  ) {
    redirect("/");
  }

  return (
    <div className="min-h-screen w-full bg-muted/50">
      {/* Header */}
      <RoleSelectionHeader user={session.user} />

      {/* Main Content */}
      <main className="pt-10 w-full flex justify-center items-center bg-secondary">
        <div className=" w-full px-4">
          <RoleSelection />
        </div>
      </main>
    </div>
  );
}
