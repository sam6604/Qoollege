import { redirect } from "next/navigation";
import OnboardingClient from "./onboarding-client";
import { SidebarProvider } from "@/components/ui/sidebar";
import getUserServer from "@/utils/get-user-server";
import { headers } from "next/headers";

// Error page component for user-friendly error display
function OnboardingErrorPage({
  title,
  message,
  actionText = "Try Again",
  actionHref = "/sign-in",
}: {
  title: string;
  message: string;
  actionText?: string;
  actionHref?: string;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-8 text-center">
        <div className="mb-6">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <svg
              className="h-6 w-6 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.5"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
          </div>
        </div>
        <h1 className="text-xl font-semibold text-gray-900 mb-4">{title}</h1>
        <p className="text-gray-600 mb-6">{message}</p>
        <a
          href={actionHref}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-xs text-white bg-blue-600 hover:bg-blue-700 focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
        >
          {actionText}
        </a>
      </div>
    </div>
  );
}

export default async function OnboardingPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Check if user is authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  // Handle roles - convert single role object to array if needed
  const roles = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles.map((role: { role: string }) => role.role)
      : [(userData.roles as { role: string }).role]
    : [];

  // Check if user has completed onboarding or has restricted roles
  if (
    userData.state === "completed" ||
    roles.includes("PARENT") ||
    roles.includes("STAFF") ||
    roles.includes("SUPERUSER") ||
    roles.includes("COUNSELOR")
  ) {
    redirect("/");
  }

  // Check if user doesn't have STUDENT role (should have been assigned during role selection)
  if (!roles.includes("STUDENT")) {
    redirect("/role-selection");
  }

  // Transform user data to match the expected format for OnboardingClient
  const userForClient = {
    id: userData.id,
    sub: userData.id, // Use id as sub for compatibility
    email: userData.email,
    name:
      userData.name ||
      `${userData.firstName || ""} ${userData.lastName || ""}`.trim() ||
      userData.email,
    firstName: userData.firstName || "",
    lastName: userData.lastName || "",
    roles: roles,
    scid: userData.stripeCustomerId || "",
    isActive: userData.isActive,
    stripeSubscriptionStatus: userData.stripeSubscriptionStatus,
  };

  // Use userData directly as basicDetails since it contains all user information
  const basicDetails = {
    id: userData.id,
    email: userData.email,
    firstName: userData.firstName,
    lastName: userData.lastName,
    name: userData.name,
    state: userData.state,
    dateOfBirth: userData.dateOfBirth,
    gender: userData.gender,
    phoneNumber: userData.phoneNumber,
    parentEmail: userData.parentEmail,
    about: userData.about || undefined, // Convert null to undefined for type compatibility
    currentGrade: userData.currentGrade,
    preference: userData.preference,
    // Add any other fields that the OnboardingClient might need
  };

  return (
    <SidebarProvider sidebarWidth="20rem" className="p-0">
      <OnboardingClient
        user={userForClient as any}
        basicDetails={basicDetails as any}
      />
    </SidebarProvider>
  );
}
