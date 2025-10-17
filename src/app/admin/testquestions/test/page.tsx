import { Suspense } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import getUserServer from "@/utils/get-user-server";
import { getQuestionsWithFilters } from "@/lib/actions/admin/questions";
import { Loader2 } from "lucide-react";

export default async function TestPage() {
  const headersList = await headers();
  const userData = await getUserServer(headersList);

  // Redirect to sign-in if no user session
  if (!userData) {
    redirect("/sign-in");
  }

  // Check if user has admin access (STAFF or SUPERUSER role)
  const roles = userData.roles
    ? Array.isArray(userData.roles)
      ? userData.roles.map((role: { role: string }) => role.role)
      : [userData.roles].map((role: { role: string }) => role.role)
    : [];

  const hasAdminAccess = roles.includes("STAFF") || roles.includes("SUPERUSER");
  
  if (!hasAdminAccess) {
    redirect("/sign-in");
  }

  // Test the database query
  try {
    const questionsData = await getQuestionsWithFilters({
      skip: 0,
      limit: 5,
    });

    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4">Test Questions Implementation</h1>
        <div className="space-y-4">
          <p>Total questions found: {questionsData.count}</p>
          <div className="space-y-2">
            {questionsData.data.map((question) => (
              <div key={question.id} className="p-4 border rounded">
                <p><strong>ID:</strong> {question.id}</p>
                <p><strong>Test Type:</strong> {question.testType}</p>
                <p><strong>Subject:</strong> {question.subject}</p>
                <p><strong>Difficulty:</strong> {question.difficulty}</p>
                <p><strong>Status:</strong> {question.status}</p>
                <p><strong>Question Text:</strong> {question.content?.question_text || "No question text"}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  } catch (error) {
    return (
      <div className="p-6">
        <h1 className="text-2xl font-bold mb-4 text-red-600">Error</h1>
        <p>Failed to load questions: {error instanceof Error ? error.message : "Unknown error"}</p>
      </div>
    );
  }
}
