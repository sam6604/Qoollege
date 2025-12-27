import { SidebarProvider, SidebarInset, Header } from "@/components/ui/sidebar";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { LinkedAccountProvider } from "@/contexts/linked-account-context";
import { LinkedSidebarWrapper } from "@/components/linked-accounts/linked-sidebar-wrapper";
import { handlePostSignup } from "@/lib/actions/post-signup";
import Image from "next/image";

// Force dynamic rendering for all dashboard pages
export const dynamic = "force-dynamic";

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

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{
    login?: string;
  }>;
}) {
  const { login } = await params;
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

  // Fallback: Handle users who signed up but didn't get a role assigned
  // This can happen with OAuth signups if the callback didn't execute properly
  if (roles.length === 0 && userData.id) {
    // Call post-signup handler to assign role and send welcome email
    await handlePostSignup({
      userId: userData.id,
      email: userData.email,
      firstName: userData.firstName ? userData.firstName : undefined,
      name: userData.name ? userData.name : undefined,
    });

    // Refresh to get the newly assigned role
    redirect("/");
  }

  // Calculate user access permissions on server side
  const userAccess = getUserAccess(roles);

  // handling internal-role redirects
  if (login === "true" && roles.includes("COUNSELOR")) {
    redirect("/counselor/tasks");
  }
  if (login === "true" && roles.includes("SUPERUSER")) {
    redirect("/admin");
  }
  if (login === "true" && roles.includes("STAFF")) {
    redirect("/staff");
  }

  // handling student/parent redirects
  // Skip onboarding/role-selection for LINKED users
  const isLinked = roles.includes("LINKED");

  if (
    !roles.includes("COUNSELOR") &&
    !roles.includes("SUPERUSER") &&
    !roles.includes("STAFF") &&
    !isLinked
  ) {
    // Redirect to role-selection if neither STUDENT nor PARENT is assigned
    const hasStudentRole = roles.includes("STUDENT");
    const hasParentRole = roles.includes("PARENT");

    if (!hasStudentRole && !hasParentRole) {
      redirect("/role-selection");
    }

    if (hasStudentRole && userData.state === "basic-info") {
      // Only redirect to onboarding if they haven't completed basic info
      redirect("/onboarding");
    }

    // else if (login === "true" && hasStudentRole && userData.state === "completed") {
    //   redirect("/");
    // }
  }

  // Check if user has active subscription
  const subscriptionActive = userData.stripeSubscriptionStatus === "active";

  // Transform user data to match Header component's expected User interface
  // Only include the fields that the Header component actually uses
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

  // Prepare current user info for sidebar/account switcher
  const currentUser = {
    id: userData.id,
    name: headerUser.name,
    email: userData.email,
    image: userData.image,
    currentGrade: userData.currentGrade,
  };

  return (
    <div className="relative dark:bg-linear-to-t dark:from-[#AF91FF]/30 dark:via-[#092262] dark:to-[#011246]">
      <LinkedAccountProvider>
        <SidebarProvider>
          <Header user={headerUser} userAccess={userAccess} />
          <LinkedSidebarWrapper
            defaultSubscriptionActive={subscriptionActive}
            userRoles={roles}
            scid={userData.stripeCustomerId || ""}
            currentUserId={userData.id}
            currentUser={currentUser}
          />
          <SidebarInset>
            <main className="h-full p-2 md:px-4 md:py-2 mt-16">{children}</main>
          </SidebarInset>
        </SidebarProvider>
      </LinkedAccountProvider>
      <div className="fixed -bottom-10 -left-40 h-150 w-150  p-2 rotate-24">
        <Image
          alt="Ollie"
          src="/ollie.png"
          height={50}
          width={50}
          className="w-full h-full object-contain dark:grayscale-100 opacity-20 "
        />
      </div>
    </div>
  );
}
