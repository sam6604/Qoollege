import ComparePage from "@/components/compare/compare-page";
import type { University } from "@/types/university";

export default async function Compare() {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities`
  );

  if (!response.ok) {
    console.error("Failed to fetch universities");
    return (
      <p className="text-center text-red-500">Failed to load universities.</p>
    );
  }

  const universities: University[] = await response.json();

  return <ComparePage universities={universities} />;
}
