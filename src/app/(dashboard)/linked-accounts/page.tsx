import { getLinkedAccounts } from "@/lib/actions/linked-accounts";
import { LinkedAccountsManager } from "@/components/linked-accounts/linked-accounts-manager";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

export const dynamic = "force-dynamic";

export default async function LinkedAccountsPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  if (!userData) {
    redirect("/sign-in");
  }

  // Check if user has STUDENT role
  const roles: string[] = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  const isStudent = roles.includes("STUDENT");

  if (!isStudent) {
    redirect("/");
  }

  // Fetch linked accounts data
  const result = await getLinkedAccounts();

  if (!result.success || !("data" in result)) {
    return (
      <div className="container mx-auto py-8">
        <h1 className="text-2xl font-bold mb-6">Linked Accounts</h1>
        <p className="text-muted-foreground">
          Failed to load linked accounts.{" "}
          {"error" in result && result.error
            ? result.error
            : "Please try again later."}
        </p>
      </div>
    );
  }

  // Type guard ensures result.data exists
  const { linkedAccounts, invitations } = result.data;

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Linked Accounts</h1>
        <p className="text-muted-foreground">
          Invite parents or guardians to view your college preparation progress.
          They'll have read-only access to your test results, recommendations,
          taskboard, and preferences.
        </p>
      </div>

      <LinkedAccountsManager
        linkedAccounts={linkedAccounts}
        invitations={invitations}
      />
    </div>
  );
}
