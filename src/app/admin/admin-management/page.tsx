import { Suspense } from "react";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import AdminManagementClient from "@/components/admin/admin-management/admin-management-client";

export default async function AdminManagementPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect if not authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  // Extract user roles
  const roles: string[] = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles
          .map((role: { role: string }) => role.role)
          .filter(Boolean)
      : [userData.roles].filter(Boolean)
    : [];

  // Only SUPERUSER can access admin management
  if (!roles.includes("SUPERUSER")) {
    redirect("/admin/dashboard");
  }

  return (
    <div className="h-[calc(100vh-5rem)] w-full flex flex-col mt-4">
      <Suspense
        fallback={
          <div className="flex-1 flex flex-col gap-4 p-4 min-h-0">
            <div className="flex justify-between items-center shrink-0">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-10 w-32" />
            </div>
            <div className="flex gap-4 shrink-0">
              <Skeleton className="h-10 w-64" />
              <Skeleton className="h-10 w-32" />
            </div>
            <div className="flex-1 min-h-0 border rounded-lg overflow-hidden">
              <div className="p-4 space-y-4 overflow-auto h-full">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            </div>
          </div>
        }
      >
        <AdminManagementClient />
      </Suspense>
    </div>
  );
}

