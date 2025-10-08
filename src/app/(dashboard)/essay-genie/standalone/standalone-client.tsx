"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Star } from "lucide-react";
import PIQList from "@/components/essay-genie/piq-list";
import { getStandalonePiqsAction } from "@/lib/actions/essay-genie";
import type { essayPiq } from "@/types/essay-genie";
import toast from "react-hot-toast";

interface StandaloneClientProps {
  user: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    name?: string;
    isActive: boolean;
  };
}

export default function StandaloneClient({ user }: StandaloneClientProps) {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const router = useRouter();

  // Check terms acceptance (client-side only)
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("essay_genie_terms_acceptance")) {
        router.push("/essay-genie");
      }
    }
  }, [router]);

  const fetchStandalonePIQs = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);

    try {
      const result = await getStandalonePiqsAction();

      if (!result.success) {
        throw new Error(result.error || "Failed to load PIQs");
      }

      if (!result.data) {
        throw new Error("No data received");
      }

      const essayQuestions = result.data.piq_objects.map((question: any) => ({
        id: question.id,
        universityId: null,
        programId: null,
        question: question.question,
        wordLimit: question.word_limit,
        ucq_generated: question.ucq_generated,
        universityName: null,
        programName: null,
      }));

      setEssayPiq(essayQuestions);
    } catch (error) {
      console.error("Error fetching standalone PIQs:", error);
      toast.error("Failed to load general questions. Please try again.");
      setHasError(true);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchStandalonePIQs();
  }, [fetchStandalonePIQs]);

  const handleRetry = () => {
    fetchStandalonePIQs();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
          <p className="text-muted-foreground">Loading your essays...</p>
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
        <h2 className="text-2xl font-bold text-destructive mb-4">
          Failed to load questions
        </h2>
        <p className="text-muted-foreground mb-6">
          Something went wrong while fetching the general PIQs.
        </p>
        <div className="flex gap-2">
          <Button onClick={handleRetry} variant="default">
            Try Again
          </Button>
          <Button onClick={() => router.push("/essay-genie")} variant="outline">
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Header */}
        <div className="space-y-4 mb-8">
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
                <h1 className="text-2xl font-bold">
                  General Common App Essays
                </h1>
                <p className="text-sm text-muted-foreground">
                  Universal questions for all colleges
                </p>
              </div>
            </div>
            <Star className="h-7 w-7 text-primary" />
          </div>

          {/* Description */}
          <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200/50 rounded-lg p-4">
            <p className="text-sm text-muted-foreground">
              These are the essential Common Application essays that most
              colleges require. Start here to build a strong foundation for your
              college applications.
            </p>
          </div>
        </div>

        {/* PIQ List */}
        <PIQList
          piqs={essayPiq}
          title="Personal Insight Questions"
          subtitle="Essential essays for your college applications"
          badgeText={`${essayPiq.length} Questions`}
          badgeIcon={<Star className="h-5 w-5 text-primary" />}
          showSearch={essayPiq.length > 5}
          showAddButton={false}
          emptyStateTitle="No questions available yet"
          emptyStateDescription="Check back later or explore university-specific essays"
        />
      </div>
    </div>
  );
}
