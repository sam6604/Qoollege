import { Card, CardContent } from "@/components/ui/card";
import { getAllStandalonePiqs } from "@/lib/actions/admin/piqs";
import PIQsListClient from "@/components/admin/piqs/piqs-list-client";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default async function PIQManagementPage() {
  const result = await getAllStandalonePiqs();

  if (result.error) {
    return (
      <div className="p-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-center text-red-500">
              Error loading PIQs: {result.error.message}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const piqs = result.data ?? [];

  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[400px]">
          <Loader2 className="h-6 w-6 text-primary animate-spin" />
        </div>
      }
    >
      <PIQsListClient initialPiqs={Array.isArray(piqs) ? piqs : []} />
    </Suspense>
  );
}

