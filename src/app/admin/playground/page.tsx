import RecommendationPlayground from "@/components/admin/playground/recommendation-playground";
import { getPlaygroundInitialData } from "@/lib/actions/admin/playground";

export default async function PlaygroundPage() {
  // Fetch initial data on the server
  const initialDataResult = await getPlaygroundInitialData();

  // Handle error case
  if (!initialDataResult.success || !initialDataResult.data) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <h2 className="text-red-800 font-semibold mb-2">
            Error Loading Playground
          </h2>
          <p className="text-red-600">
            {"error" in initialDataResult
              ? initialDataResult.error
              : "Failed to load initial data"}
          </p>
        </div>
      </div>
    );
  }

  return <RecommendationPlayground initialData={initialDataResult.data} />;
}
