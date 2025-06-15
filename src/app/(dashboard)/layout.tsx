import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { logout } from "../(auth)/actions/auth-actions";
import { HelpSupportButton } from "@/components/help/help-support-button";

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

  if (login === "true" && session.user.roles.includes("COUNSELOR")) {
    redirect("/counselor/tasks");
  }

  if (login === "true" && session.user.roles.includes("SUPERUSER")) {
    redirect("/admin");
  }
  if (login === "true" && session.user.roles.includes("STAFF")) {
    redirect("/staff");
  }

  if (
    !user.is_superuser &&
    !session.user.roles.includes("STAFF") &&
    !session.user.roles.includes("COUNSELOR") &&
    !session.user.roles.includes("SUPERUSER") &&
    user.state !== "completed"
  ) {
    redirect("/onboarding");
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
        <main className="flex flex-col h-full p-2 md:px-4 md:py-2 mt-12">
          {children}
        </main>
      </SidebarInset>
      <HelpSupportButton />
    </SidebarProvider>
  );
}
