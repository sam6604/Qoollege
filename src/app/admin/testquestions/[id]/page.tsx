import { Suspense } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { QuestionDetail } from "@/components/admin/testquestions/question-detail";
import { Loader2 } from "lucide-react";

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect to sign-in if no user session
  if (!userData) {
    redirect("/sign-in");
  }

  // // Check if user has admin access (STAFF or SUPERUSER role)
  // const roles = userData.roles
  //   ? Array.isArray(userData.roles)
  //     ? userData.roles.map((role: { role: string }) => role.role)
  //     : [userData.roles].map((role: { role: string }) => role.role)
  //   : [];

  // const hasAdminAccess = roles.includes("STAFF") || roles.includes("SUPERUSER");
  
  // if (!hasAdminAccess) {
  //   redirect("/sign-in");
  // }

  return (
    <div className="container mx-auto p-6">
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[400px]">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
        }
      >
        <QuestionDetail questionId={id} />
      </Suspense>
    </div>
  );
}
