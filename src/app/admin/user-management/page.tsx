import { Suspense } from "react";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";

import UsersDashboardServer from "../../../components/admin/user-management/users-dashboard-server";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function UserManagementPage({ searchParams }: PageProps) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect if not authenticated
  if (!userData) {
    redirect("/sign-in");
  }

  // Await search params
  const params = await searchParams;

  return (
    <div className="h-[calc(100vh-5rem)] w-full flex flex-col overflow-hidden mt-4">
      <Suspense
        fallback={
          <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
            <div className="w-80 flex flex-col bg-white rounded-lg border shadow-sm min-h-0">
              <div className="flex-shrink-0 p-4 border-b bg-gray-50 rounded-t-lg">
                <div className="flex items-center justify-between mb-3">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
                <Skeleton className="h-8 w-full mb-3" />
                <div className="flex items-center gap-3 justify-center mb-3">
                  <Skeleton className="h-3 w-8" />
                  <Skeleton className="h-3 w-8" />
                  <Skeleton className="h-3 w-8" />
                </div>
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-16" />
                  <Skeleton className="h-6 w-16" />
                </div>
              </div>
              <div className="flex-1 overflow-auto min-h-0 p-2">
                <div className="flex justify-center items-center h-64">
                  <Skeleton className="h-8 w-8 rounded-full animate-pulse" />
                  <Skeleton className="h-4 w-20 ml-2" />
                </div>
              </div>
            </div>
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <div className="flex-shrink-0 mb-4">
                <div className="grid w-full grid-cols-3 gap-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              </div>
              <div className="flex-1 overflow-hidden min-h-0">
                <Skeleton className="h-full w-full" />
              </div>
            </div>
          </div>
        }
      >
        <UsersDashboardServer searchParams={params} />
      </Suspense>
    </div>
  );
}