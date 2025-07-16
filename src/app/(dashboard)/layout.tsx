import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { logout } from "../(auth)/actions/auth-actions";
import { headers } from "next/headers"

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: {
    login: string;
  };
}) {
  const session = await auth();
  const { login } = await params;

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

  const roles = session.user.roles?.filter(Boolean) || [];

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

    if (!session.user.roles || (!hasStudentRole && !hasParentRole)) {
      redirect("/parent-linking/role-selection");
    } else if (login === "true" && hasParentRole) {
      redirect("/linked-accounts");
    } else if (hasStudentRole && user.state !== "completed") {
      redirect("/onboarding");
    } else if (login === "true" && hasStudentRole && user.state === "completed") {
      redirect("/");
    }
  }

  if (
    process.env.NODE_ENV !== "development" &&
    !session.user.roles.some((role) =>
      ["STAFF", "SUPERUSER", "COUNSELOR"].includes(role)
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
      {/* <Header user={{
          access_token: "test",
          firstName: "John", 
          lastName: "Doe",
          email: "john.doe@example.com",
          sub: "1234567890",
          id: "1234567890",
          name: "John Doe",
        token_type: "Bearer",
        }} />   */}
      <Header user={session.user} />
      <AppSidebar />
      <SidebarInset>
        <main className="h-full p-2 md:px-4 md:py-2 mt-16">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
