import { Card, CardContent } from "@/components/ui/card";
import { getAllInterests } from "@/lib/actions/admin/interests";
import InterestsListClient from "@/components/admin/interests/interests-list-client";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default async function InterestsManagementPage() {
  const result = await getAllInterests();

  if (result.error) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-red-500">
              Error loading interests: {result.error.message}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const interests = result.data ?? [];

  return (
  <Suspense
    fallback={
      <div className="flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-6 w-6 text-primary animate-spin" />
      </div>
    }
  >
    <InterestsListClient initialInterests={interests} />
  </Suspense>

  );
}