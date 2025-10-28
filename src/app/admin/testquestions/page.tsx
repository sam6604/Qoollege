import { Suspense } from "react";
import { QuestionsList } from "@/components/admin/testquestions/questions-list";
import { Loader2 } from "lucide-react";
import { getStaffWithQuestionCounts } from "@/lib/actions/admin/questions";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";

export default async function TestQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {

  const params = await searchParams;
  
  // Get current user data
  const headersList = await headers();
  const userData = await getUserServer(headersList);
  
  // Extract user roles
  const roles: string[] = userData?.roles
    ? Array.isArray(userData.roles)
      ? userData.roles.map((role: { role: string }) => role.role)
      : [userData.roles].map((role: { role: string }) => role.role)
    : [];
  
  // Determine if user is Staff (has STAFF role but not SUPERUSER)
  const isStaff = roles.includes("STAFF") && !roles.includes("SUPERUSER");
  const currentUserId = userData?.id;
  
  // Fetch staff data for assignee filter
  const staffData = await getStaffWithQuestionCounts();

  const search = typeof params.search === "string" ? params.search : undefined;
  const skip = params.skip ? Number(params.skip) : 0;
  const limit = params.limit ? Number(params.limit) : 100;
  
  // Handle array parameters for multi-select filters
  const test_type = Array.isArray(params.test_type) ? params.test_type : params.test_type ? [params.test_type] : undefined;
  const subject = Array.isArray(params.subject) ? params.subject : params.subject ? [params.subject] : undefined;
  const category = Array.isArray(params.category) ? params.category : params.category ? [params.category] : undefined;
  const difficulty = Array.isArray(params.difficulty) ? params.difficulty : params.difficulty ? [params.difficulty] : undefined;
  const status = Array.isArray(params.status) ? params.status : params.status ? [params.status] : undefined;
  
  const needs_cal =
    params.needs_cal === "true"
      ? true
      : params.needs_cal === "false"
        ? false
        : undefined;

  // For Staff users, auto-filter by their user ID if no assignee filter is set
  let assignee = Array.isArray(params.assignee) ? params.assignee : params.assignee ? [params.assignee] : undefined;
  
  if (isStaff && currentUserId && !assignee) {
    // Auto-filter to current user's questions if no assignee filter exists
    assignee = [currentUserId];
  }

  const filterParams = {
    search,
    skip,
    limit,
    test_type,
    subject,
    category,
    difficulty,
    status,
    needs_cal,
    assignee,
  };

  // Transform staff data for assignee options
  const assigneeOptions = staffData.map((staff) => ({
    value: staff.id,
    label: `${staff.firstName || ""} ${staff.lastName || ""}`.trim() || "Unnamed User",
    email: staff.email,
    questionCount: staff.questionCount,
    checked: false,
  }));

  return (
    <div>
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[400px]">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
        }
      >
        <QuestionsList 
          filters={filterParams} 
          assigneeOptions={assigneeOptions}
          isStaff={isStaff}
          currentUserId={currentUserId}
        />
      </Suspense>
    </div>
  );
}