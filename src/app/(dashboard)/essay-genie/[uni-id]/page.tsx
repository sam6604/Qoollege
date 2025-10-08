"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, BookOpen, University } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import type { essayPiq } from "@/types/essay-genie";
import LoadingAnimation from "@/components/essay-genie/loading-animation";
import toast from "react-hot-toast";

export default function UniversityOnlyPIQPage() {
  const [essayPiq, setEssayPiq] = useState<essayPiq[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [universityName, setUniversityName] = useState("");
  const [hasError, setHasError] = useState(false);

  const router = useRouter();
  const params = useParams();
  const uniId = params["uni-id"];

  useEffect(() => {
    if (!localStorage.getItem("essay_genie_terms_acceptance")) {
      router.push("/essay-genie");
    }
  }, [router]);

  const fetchUniversityOnlyPIQs = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/essay-genie/university/${uniId}/piqs`
      )
    );

    if (error) {
      console.error("Error fetching university-only PIQs:", error);
      toast.error("Failed to load university questions. Please try again.");
      setHasError(true);
      setIsLoading(false);
      return;
    }

    const result = await data.json();

    const essayQuestions = result.piq_objects.map((question: any) => ({
      id: question.id,
      universityId: question.university_id,
      programId: null,
      question: question.question,
      wordLimit: question.word_limit,
      ucq_generated: question.ucq_generated,
    }));

    setEssayPiq(essayQuestions);
    setUniversityName(result.university_name);
    setIsLoading(false);
  }, [uniId]);

  useEffect(() => {
    fetchUniversityOnlyPIQs();
  }, [uniId, fetchUniversityOnlyPIQs]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingAnimation size="lg" />
      </div>
    );
  }

  if (hasError) {
    return (
      <div className="min-h-screen bg-linear-to-br from-blue-50 via-white to-purple-50 flex flex-col items-center justify-center text-center px-4">
        <h2 className="text-2xl font-bold text-red-600 mb-4">
          Failed to load university questions
        </h2>
        <p className="text-gray-600 mb-6">
          Something went wrong while fetching the university-specific PIQs.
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
      <div className="py-4 px-4">
        <Card className="mb-8 shadow-lg border">
          <CardContent className="pt-4">
            <div className="text-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/essay-genie")}
                className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex items-center justify-center gap-3 mb-2">
                <University className="h-8 w-8 text-primary" />
                <h1 className="text-3xl font-bold">{universityName}</h1>
              </div>
              <p className="text-lg text-muted-foreground">
                General questions for {universityName}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* PIQ List */}
        <Card className="shadow-lg border">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" />
                University-Specific Questions
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {essayPiq.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">
                  No university-specific questions available yet
                </h3>
                <p className="text-muted-foreground mb-4">
                  University-specific questions will be added by administrators
                </p>
                <div className="space-y-2">
                  <Button
                    onClick={() => router.push("/essay-genie/standalone")}
                    variant="outline"
                    className="mr-2"
                  >
                    Try General Questions
                  </Button>
                  <Button
                    onClick={() => router.push("/essay-genie")}
                    variant="outline"
                  >
                    Select Program-Specific Questions
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-4">
                {essayPiq.map((piq, index) => (
                  <Card
                    key={piq.id}
                    className="border hover:border-ring transition-colors cursor-pointer group"
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-3">
                            <span className="flex items-center justify-center w-8 h-8 bg-primary/10 text-primary rounded-full text-sm font-semibold">
                              {index + 1}
                            </span>
                            <div className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                              University-specific
                            </div>
                          </div>
                          <p className="leading-relaxed mb-4 line-clamp-3">
                            {piq.question}
                          </p>
                          <div className="text-sm text-muted-foreground">
                            Word limit: {piq.wordLimit} words
                          </div>
                        </div>
                        <Button
                          onClick={() =>
                            router.push(`/essay-genie/piq/${piq.id}`)
                          }
                          className="ml-4 group-hover:scale-105 transition-transform"
                        >
                          {piq.ucq_generated ? "Continue" : "Start"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
