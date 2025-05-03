import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { fetchWithAuth } from "@/lib/api";
import { logout } from "../(auth)/actions/auth-actions";
import { AdminSidebar } from "@/components/layout/admin-sidebar";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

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

  if (!user.is_superuser && process.env.NODE_ENV !== "development") {
    redirect("/");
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
      <AdminSidebar />
      <SidebarInset>
        <main className="mt-10 p-2 md:px-4 md:py-2">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
