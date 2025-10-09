import { Suspense } from "react";
import { QuestionsList } from "@/components/admin/testquestions/questions-list";
import { Loader2 } from "lucide-react";

export default async function TestQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {

  const params = await searchParams;

  const search = typeof params.search === "string" ? params.search : undefined;
  const skip = params.skip ? Number(params.skip) : 0;
  const limit = params.limit ? Number(params.limit) : 100;
  const test_type = params.test_type ? String(params.test_type) : undefined;
  const subject = params.subject ? String(params.subject) : undefined;
  const category = params.category ? String(params.category) : undefined;
  const difficulty = params.difficulty ? String(params.difficulty) : undefined;
  const status = params.status ? String(params.status) : undefined;
  const needs_cal =
    params.needs_cal === "true"
      ? true
      : params.needs_cal === "false"
        ? false
        : undefined;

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
  };

  return (
    <div>
      <Suspense
        fallback={
          <div className="flex justify-center items-center min-h-[400px]">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
        }
      >
        <QuestionsList filters={filterParams} />
      </Suspense>
    </div>
  );
}