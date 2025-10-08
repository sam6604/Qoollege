import { AppSidebar } from "@/components/layout/sidebar";
import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

import { AdminSidebar } from "@/components/layout/admin-sidebar";

// Force dynamic rendering for all admin pages
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = await headers();

  // Get user with session and roles using Better Auth
  const userData = await getUserServer(headersList);

  // Redirect to sign-in if no user session
  if (!userData) {
    redirect("/sign-in");
  }

  // Extract user roles from the user data
  // Handle both single role object and potential array of roles
  const roles: string[] = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  // Check if user has STAFF or SUPERUSER role
  if (!roles.includes("STAFF") && !roles.includes("SUPERUSER")) {
    redirect("/");
  }

  const isSuperuser = roles.includes("SUPERUSER");

  // Transform user data to match Header component's expected User interface
  const headerUser = {
    id: userData.id,
    name:
      userData.name ||
      `${userData.firstName || ""} ${userData.lastName || ""}`.trim() ||
      userData.email,
    email: userData.email,
    image: userData.image,
    firstName: userData.firstName,
    lastName: userData.lastName,
  };

  return (
    <SidebarProvider>
      <Header user={headerUser} />
      <AdminSidebar isSuperuser={isSuperuser} />
      <SidebarInset>
        <main className="mt-10 p-2 md:px-4 md:py-2">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
