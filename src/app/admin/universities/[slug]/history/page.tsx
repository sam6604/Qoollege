import { HistoryView } from "./history-view";
import { getUniversityBySlug } from "@/lib/actions/admin/universities";
import CardIdDisplay from "@/components/admin/universities/card-id-display";
import { ChevronLeft, History } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isValidSlug } from "@/lib/utils/slug-validation";

type PageProps = {
  slug: string;
};

export default async function UniversityHistoryPage({
  params,
}: {
  params: Promise<PageProps>;
}) {
  const { slug } = await params;

  // Validate slug format server-side
  if (!isValidSlug(slug)) {
    return notFound();
  }

  const university = await getUniversityBySlug(slug);
  if (!university) {
    return notFound();
  }
  const universityId = university.id;

  return (
    <main className="w-full max-h-screen mt-4">
      <h1 className="font-bold text-2xl px-6 py-4 flex items-center gap-2 border-b bg-white sticky top-0 z-10">
        <Link href={`/admin/universities/${slug}`}>
          <ChevronLeft className="size-8 stroke-primary" />
        </Link>
        <History className="size-6" />
        <div className="flex items-center gap-2">
          History for{" "}
          <CardIdDisplay
            sCardId={university?.s_card_id || 0}
            name={university?.name || ""}
          />
        </div>
      </h1>

      <div className="w-full px-6 py-4">
        <Suspense fallback={<div>Loading history...</div>}>
          <HistoryView universityId={universityId} />
        </Suspense>
      </div>
    </main>
  );
}




