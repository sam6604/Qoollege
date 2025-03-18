import { Suspense } from "react";
import { UniversityList } from "@/components/universities/university-list";
import { UniversityFilters } from "@/components/universities/university-filters";
import { Skeleton } from "@/components/ui/skeleton";
import { getUniversities } from "@/lib/api";
import { parseFiltersFromSearchParams } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  // Parse filters from search params - ensure searchParams is properly handled
  const { filters, skip, limit } = parseFiltersFromSearchParams(searchParams);

  // Fetch universities with filters
  const { universities, total, currentPage, totalPages } =
    await getUniversities(filters, skip, limit);

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-8">Find Universities</h1>

      <div className="flex flex-col md:flex-row gap-8">
        <div className="w-full md:w-80 shrink-0">
          <UniversityFilters initialFilters={filters} />
        </div>

        <div className="flex-1">
          <Suspense fallback={<UniversityListSkeleton />}>
            <UniversityList
              universities={universities}
              total={total}
              currentPage={currentPage}
              pageSize={limit}
            />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

function UniversityListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-8 w-32" />
      </div>

      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-lg border bg-card p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          </div>
        </div>
      ))}

      <Skeleton className="h-10 w-full" />
    </div>
  );
}
