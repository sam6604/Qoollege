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

  if (
    !session.user.roles.includes("STAFF") &&
    process.env.NODE_ENV !== "development"
  ) {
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
