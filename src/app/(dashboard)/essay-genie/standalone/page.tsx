"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Star } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { essayPiq } from "@/types/essay-genie";
import LoadingAnimation from "@/components/essay-genie/loading-animation";
import PIQList from "@/components/essay-genie/piq-list";
import toast from "react-hot-toast";

export default function StandalonePIQPage() {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const router = useRouter();

  useEffect(() => {
    if (!localStorage.getItem("essay_genie_terms_acceptance")) {
      router.push("/essay-genie");
    }
  }, [router]);

  const fetchStandalonePIQs = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/standalone/piqs`
      )
    );

    if (error) {
      console.error("Error fetching standalone PIQs:", error);
      toast.error("Failed to load general questions. Please try again.");
      setHasError(true);
      setIsLoading(false);
      return;
    }

    const result = await data.json();

    const essayQuestions = result.piq_objects.map((question: any) => ({
      id: question.id,
      universityId: null,
      programId: null,
      question: question.question,
      wordLimit: question.word_limit,
      ucq_generated: question.ucq_generated,
    }));

    setEssayPiq(essayQuestions);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchStandalonePIQs();
  }, [fetchStandalonePIQs]);


  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingAnimation size="lg" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
        <h2 className="text-2xl font-bold text-red-600 mb-4">
          Failed to load questions
        </h2>
        <p className="text-gray-600 mb-6">
          Something went wrong while fetching the general PIQs.
        </p>
        <Button
          onClick={() => router.refresh()}
          className="bg-primary text-primary-foreground"
        >
          Refresh Page
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Compact Header */}
        <div className="space-y-4 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/essay-genie")}
                className="h-8 w-8"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className="text-xl font-bold">General Common App Essays</h1>
                <p className="text-xs text-muted-foreground">Universal questions for all colleges</p>
              </div>
            </div>
            <Star className="h-6 w-6 text-primary" />
          </div>
        </div>

        {/* PIQ List using the generic component */}
        <PIQList
          piqs={essayPiq}
          title="Personal Insight Questions"
          badgeText={`${essayPiq.length} Questions`}
          badgeIcon={<Star className="h-5 w-5 text-primary" />}
          showSearch={true}
          showAddButton={false}
          emptyStateTitle="No questions available yet"
          emptyStateDescription="Check back later or explore university-specific essays"
        />
      </div>
    </div>
  );
}