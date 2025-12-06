import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { redirect } from "next/navigation";
import { CounsellorAssignmentClient } from "./counsellor-assignment-client";
import {
  getAssignments,
  getAssignmentStats,
} from "@/lib/actions/admin/counselor-assignments";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      {/* Stats cards skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="border rounded-lg p-6">
            <Skeleton className="h-4 w-24 mb-2" />
            <Skeleton className="h-8 w-16" />
          </div>
        ))}
      </div>
      {/* Button skeleton */}
      <Skeleton className="h-10 w-64" />
      {/* Table skeleton */}
      <div className="border rounded-lg p-4">
        <Skeleton className="h-6 w-48 mb-4" />
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

async function CounsellorAssignmentContent({
  page,
  pageSize,
}: {
  page: number;
  pageSize: number;
}) {
  const [assignmentsResult, stats] = await Promise.all([
    getAssignments(page, pageSize),
    getAssignmentStats(),
  ]);

  return (
    <CounsellorAssignmentClient
      assignmentsData={assignmentsResult.data}
      pagination={{
        currentPage: assignmentsResult.currentPage,
        totalPages: assignmentsResult.totalPages,
        totalCount: assignmentsResult.totalCount,
        pageSize: assignmentsResult.pageSize,
      }}
      stats={stats}
    />
  );
}

export default async function CounsellorAssignmentPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Check if user is authenticated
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

  // Only SUPERUSER can access this page
  if (!roles.includes("SUPERUSER")) {
    redirect("/admin/dashboard");
  }

  // Await the searchParams promise and extract pagination parameters
  const params = await searchParams;
  const page = params.page ? Number(params.page) : 1;
  const pageSize = 10;

  return (
    <div className="container mx-auto py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Counsellor Assignment</h1>
        <p className="text-muted-foreground mt-2">
          Assign counsellors to students and manage existing assignments.
        </p>
      </div>

      <Suspense fallback={<LoadingSkeleton />}>
        <CounsellorAssignmentContent page={page} pageSize={pageSize} />
      </Suspense>
    </div>
  );
}
