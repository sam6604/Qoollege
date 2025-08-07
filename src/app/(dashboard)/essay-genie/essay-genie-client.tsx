"use client";

import { useEffect, useState } from "react";
import { Sparkles, BookOpen, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import { tryCatch } from "@/lib/try-catch";
import toast from "react-hot-toast";
import UniversityProgramSelector from "@/components/essay-genie/university-program-select";
import EssayGenieDashboard from "@/components/essay-genie/dashboard";
import TermsAndConditions from "@/components/essay-genie/terms-and-conditions";
import type { UniversityProgramStats } from "@/types/essay-genie";
import type { Session } from "next-auth";

interface EssayGenieClientProps {
  user: Session["user"];
}

export default function EssayGenieClient({ user }: EssayGenieClientProps) {
  const [selectedUniversity, setSelectedUniversity] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const [selectedProgram, setSelectedProgram] = useState<{
    id: string;
    name: string;
    designation: string;
  } | null>(null);

  const [isStarting, setIsStarting] = useState(false);
  const [universityProgramStats, setUniversityProgramStats] = useState<
    UniversityProgramStats[]
  >([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const router = useRouter();

  // Check terms acceptance
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!localStorage.getItem("essay_genie_terms_acceptance")) {
        // Will be handled by TermsAndConditions component
        return;
      }
    }
  }, []);

  const fetchUniversityProgramStats = async () => {
    setIsLoadingStats(true);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/overview`
      )
    );

    if (error) {
      console.error("Error fetching college program stats:", error);
      toast.error("Failed to load your essay history");
      setIsLoadingStats(false);
      return;
    }

    const result = await data.json();
    setUniversityProgramStats(result);
    setIsLoadingStats(false);
  };

  useEffect(() => {
    fetchUniversityProgramStats();
  }, []);

  // Add handler for university selection that resets program
  const handleUniversitySelect = (
    university: { id: string; name: string } | null
  ) => {
    setSelectedUniversity(university);
    // Reset program when university changes
    setSelectedProgram(null);
  };

  const handleStart = async () => {
    if (!selectedUniversity?.id || !selectedProgram?.id) return;

    setIsStarting(true);

    // Add a small delay for better UX
    setTimeout(() => {
      router.push(
        `/essay-genie/${selectedUniversity.id}/${selectedProgram.id}`
      );
    }, 1000);
  };

  // Show terms if not accepted
  if (
    typeof window !== "undefined" &&
    !localStorage.getItem("essay_genie_terms_acceptance")
  ) {
    return <TermsAndConditions />;
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-8 px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="p-3 bg-primary rounded-full">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-primary">Essay Genie</h1>
          </div>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Transform your college application essays with AI-powered guidance.
            Select your university and program to get started.
          </p>
        </div>

        {/* University & Program Selection */}
        <Card className="mb-8 shadow-lg border bg-white">
          <CardHeader className="text-center pb-4">
            <CardTitle className="flex items-center justify-center gap-2 text-xl">
              <Target className="h-5 w-5 text-blue-600" />
              Choose Your Target
            </CardTitle>
          </CardHeader>
          <CardContent>
            <UniversityProgramSelector
              selectedUniversity={selectedUniversity}
              selectedProgram={selectedProgram}
              onUniversitySelect={handleUniversitySelect}
              onProgramSelect={setSelectedProgram}
            />

            <div className="flex justify-center mt-6">
              <Button
                onClick={handleStart}
                disabled={
                  !selectedUniversity?.id || !selectedProgram?.id || isStarting
                }
                className="px-8 py-3 text-lg font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-all duration-300 transform hover:scale-105 disabled:transform-none disabled:opacity-50"
              >
                {isStarting ? (
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />
                    <span>Starting your journey...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />
                    <span>Start Writing</span>
                  </div>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Dashboard */}
        {universityProgramStats.length > 0 && (
          <Card className="mb-8 shadow-lg border bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600" />
                Your Essay Journey
              </CardTitle>
            </CardHeader>
            <CardContent>
              <EssayGenieDashboard
                data={universityProgramStats}
                isLoading={isLoadingStats}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
