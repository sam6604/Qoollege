import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { logout } from "../(auth)/actions/auth-actions";
// Helper function to determine user access permissions
function getUserAccess(roles: string[]) {
  const isStaff = roles.includes("STAFF");
  const isSuperUser = roles.includes("SUPERUSER");
  const isCounselor = roles.includes("COUNSELOR");

  return {
    showAdminLink: isStaff || isSuperUser,
    showCounselorLink: isCounselor,
    showStaffContent: isStaff || isSuperUser || isCounselor,
  };
}

// Helper function to retry session loading with exponential backoff
async function getSessionWithRetry(maxRetries = 3): Promise<import("next-auth").Session | null> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const session = await auth();
      if (session?.user?.email) {
        return session;
      }

      // If no session and not the last attempt, wait before retrying
      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 100 * attempt)); // 100ms, 200ms, 300ms
      }
    } catch (error) {
      console.error(`Session attempt ${attempt} failed:`, error);
      if (attempt === maxRetries) throw error;
    }
  }
  return null;
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: {
    login: string;
  };
}) {
  const { login } = await params;

  // Use retry logic for session loading, especially important for fresh logins
  const session = await getSessionWithRetry(login === "true" ? 5 : 3);

  if (!session?.user?.email) {
    redirect("/sign-in");
  }

  const fetchUser = await fetchWithAuth(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
    {
      method: "GET",
    },
    session.backendToken
  );

  if (!fetchUser.ok) {
    return (
      <>
        Something went wrong. Please contact support or{" "}
        <form action={logout} className="inline-block">
          <button
            type="submit"
            className="w-full text-left inline-block underline text-blue-600"
          >
            Log out
          </button>
        </form>{" "}
        and sign-in again.
      </>
    );
  }
  const user = await fetchUser.json();

  const roles = session.user.roles ? session.user.roles.filter(Boolean) : [];

  // Calculate user access permissions on server side
  const userAccess = getUserAccess(roles);

  if (login === "true" && roles.includes("COUNSELOR")) {
    redirect("/counselor/tasks");
  }
  if (login === "true" && roles.includes("SUPERUSER")) {
    redirect("/admin");
  }
  if (login === "true" && roles.includes("STAFF")) {
    redirect("/staff");
  }

  if (
    !roles.includes("COUNSELOR") &&
    !roles.includes("SUPERUSER") &&
    !roles.includes("STAFF")
  ) {
    // Redirect to role-selection if neither STUDENT nor PARENT is assigned
    const hasStudentRole = roles.includes("STUDENT");
    const hasParentRole = roles.includes("PARENT");

    if (!hasStudentRole && !hasParentRole) {
      redirect("/parent-linking/role-selection");
    } else if (hasStudentRole && user.state !== "completed") {
      redirect("/onboarding");
    }

    // else if (login === "true" && hasStudentRole && user.state === "completed") {
    //   redirect("/");
    // }
  }

  if (
    // process.env.NODE_ENV !== "development" &&
    !session.user.roles.some((role: string) =>
      ["STAFF", "SUPERUSER", "COUNSELOR", "PARENT"].includes(role)
    ) &&
    user.stripe_subscription_status !== "active"
  ) {
    const response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=finalize`,
      {
        method: "POST",
      },
      session.backendToken
    );

    if (!response.ok) {
      return (
        <>
          Something went wrong. Please contact support or{" "}
          <form action={logout} className="inline-block">
            <button
              type="submit"
              className="w-full text-left inline-block underline text-blue-600"
            >
              Log out
            </button>
          </form>{" "}
          and sign-in again.
        </>
      );
    }

    redirect("/onboarding?step=finalize");
  }

  return (
    <SidebarProvider>
      <Header user={session.user} userAccess={userAccess} />
      <AppSidebar />
      <SidebarInset>
        <main className="h-full p-2 md:px-4 md:py-2 mt-16">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
