import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { CounsellorSidebar } from "@/components/layout/counsellor-sidebar";

// Force dynamic rendering for all counselor pages
export const dynamic = "force-dynamic";

export default async function CounselorLayout({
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
  const roles: string[] = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  // Check if user has COUNSELOR role
  if (!roles.includes("COUNSELOR")) {
    redirect("/");
  }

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
      <CounsellorSidebar />
      <SidebarInset>
        <main className="mt-20 p-2 md:px-4 md:py-2">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
