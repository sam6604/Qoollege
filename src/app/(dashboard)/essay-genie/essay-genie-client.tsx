"use client";

import { useEffect, useState } from "react";
import { Sparkles, BookOpen, Target, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchWithAuth } from "@/lib/api";
import { useRouter } from "next/navigation";
import { tryCatch } from "@/lib/try-catch";
import toast from "react-hot-toast";
import PIQList from "@/components/essay-genie/piq-list";
import TermsAndConditions from "@/components/essay-genie/terms-and-conditions";
import type { UniversityProgramStats } from "@/types/essay-genie";
import type { essayPiq } from "@/types/essay-genie";
import type { Session } from "next-auth";

interface EssayGenieClientProps {
  user: Session["user"];
}

export default function EssayGenieClient({ user }: EssayGenieClientProps) {
  const [showTerms, setShowTerms] = useState(false);
  const [isClient, setIsClient] = useState(false);
  const [showNewEssayOptions, setShowNewEssayOptions] = useState(false);
  const [allPIQs, setAllPIQs] = useState<essayPiq[]>([]);
  const [isLoadingAllPIQs, setIsLoadingAllPIQs] = useState(true);
  const router = useRouter();


  const fetchAllPIQs = async () => {
    setIsLoadingAllPIQs(true);
    const allPIQsList: essayPiq[] = [];

    try {
      // Fetch standalone PIQs
      const { data: standaloneData, error: standaloneError } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/standalone/piqs`
        )
      );

      if (!standaloneError && standaloneData) {
        const standaloneResult = await standaloneData.json();
        const standalonePIQs = standaloneResult.piq_objects.map((piq: any) => ({
          id: piq.id,
          universityId: null,
          programId: null,
          question: piq.question,
          wordLimit: piq.word_limit,
          ucq_generated: piq.ucq_generated,
          universityName: null,
          programName: null,
        }));
        allPIQsList.push(...standalonePIQs);
      }

      // Fetch university-program specific PIQs
      const { data: statsData, error: statsError } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/overview`
        )
      );

      if (!statsError && statsData) {
        const statsResult = await statsData.json();
        const stats = Array.isArray(statsResult) ? statsResult : [];

        // For each university-program combination, fetch the PIQs
        for (const stat of stats) {
          if (stat.university_id && stat.program_id) {
            const { data: piqData, error: piqError } = await tryCatch(
              fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay-genie/piq`,
                {
                  method: "POST",
                  body: JSON.stringify({
                    university_id: stat.university_id,
                    program_id: stat.program_id,
                  }),
                }
              )
            );

            if (!piqError && piqData) {
              const piqResult = await piqData.json();
              const universityPIQs = piqResult.piq_objects.map((piq: any) => ({
                id: piq.id,
                universityId: piq.university_id,
                programId: piq.program_id,
                question: piq.question,
                wordLimit: piq.word_limit,
                ucq_generated: piq.ucq_generated,
                universityName: piqResult.university_name,
                programName: piqResult.program_name,
              }));
              allPIQsList.push(...universityPIQs);
            }
          }
        }
      }

      setAllPIQs(allPIQsList);
    } catch (error) {
      console.error("Error fetching all PIQs:", error);
      toast.error("Failed to load your essays");
    }

    setIsLoadingAllPIQs(false);
  };

  useEffect(() => {
    fetchAllPIQs();
  }, []);

  // Filter PIQs to show only those in progress (ucq_generated = true)
  const inProgressPIQs = allPIQs.filter(piq => piq.ucq_generated === true);
  
  // Auto-expand new essay options if user has no in-progress essays
  const hasExistingEssays = inProgressPIQs.length > 0;
  
  useEffect(() => {
    if (!isLoadingAllPIQs && !hasExistingEssays) {
      setShowNewEssayOptions(true);
    }
  }, [isLoadingAllPIQs, hasExistingEssays]);

  // Handle client-side hydration
  useEffect(() => {
    setIsClient(true);
    
    // Check if terms have been accepted
    const termsAccepted = localStorage.getItem("essay_genie_terms_acceptance");
    if (!termsAccepted) {
      setShowTerms(true);
    }
  }, []);


  // Show terms if not accepted (avoid hydration mismatch)
  if (isClient && showTerms) {
    return <TermsAndConditions />;
  }

  // Show loading during hydration
  if (!isClient) {
    return (
      <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
          <p className="text-muted-foreground">Loading Essay Genie...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-6 px-4">
        {/* Start New Essay Button - Only show if user has existing essays */}
        {!!hasExistingEssays && (
          <div className="mb-6 flex justify-end">
            <Button 
              onClick={() => setShowNewEssayOptions(!showNewEssayOptions)}
              className="px-4 py-2"
              variant={showNewEssayOptions ? "secondary" : "default"}
              size="sm"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              {showNewEssayOptions ? "Close" : "Start New Essay"}
            </Button>
          </div>
        )}

        {/* Welcome message for users with no in-progress essays */}
        {!hasExistingEssays && !isLoadingAllPIQs && (
          <div className="text-center mb-6 py-8">
            <div className="mb-4">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold text-foreground mb-2">Ready to Write?</h2>
              <p className="text-muted-foreground max-w-md mx-auto">
                You don't have any essays in progress. Choose an option below to start working on your college application essays.
              </p>
            </div>
          </div>
        )}

        {/* Expandable New Essay Options */}
        {!!showNewEssayOptions && (
          <Card className="mb-6 shadow-lg border animate-in slide-in-from-top-2 duration-300">
            <CardContent className="p-6">
              <div className="grid md:grid-cols-2 gap-6">
                {/* General Essays Option - Enhanced */}
                <div 
                  className="relative p-6 border-2 border-primary/50 rounded-xl hover:border-primary transition-all hover:shadow-lg cursor-pointer group bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 overflow-hidden"
                  onClick={() => {
                    router.push('/essay-genie/standalone');
                    setShowNewEssayOptions(false);
                  }}
                >
                  {/* Recommended Badge */}
                  <div className="absolute top-3 right-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white text-xs px-3 py-1 rounded-full font-semibold">
                    Recommended
                  </div>
                  
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg shadow-md">
                      <Star className="h-7 w-7 text-white" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                        General Common App
                      </h3>
                      <p className="text-xs text-muted-foreground mt-1">Universal Essays for All Colleges</p>
                    </div>
                  </div>
                  
                  <p className="text-muted-foreground mb-4 text-sm">
                    Start with these essential essays that every college wants to see. Perfect foundation for your application.
                  </p>
                  
                  {/* Example Essay Types */}
                  <div className="space-y-2 mb-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Popular Essays Include:</p>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                        <span className="text-sm">Personal Growth & Challenges</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-purple-500 rounded-full"></div>
                        <span className="text-sm">Leadership & Community Impact</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-pink-500 rounded-full"></div>
                        <span className="text-sm">Academic Interests & Goals</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></div>
                        <span className="text-sm">Diversity & Background</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-primary/20">
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="h-3 w-3" />
                        650 words
                      </span>
                      <span className="flex items-center gap-1">
                        <Target className="h-3 w-3" />
                        All colleges
                      </span>
                    </div>
                    <div className="flex items-center text-primary font-semibold group-hover:translate-x-1 transition-transform">
                      <span>Start</span>
                      <Sparkles className="h-4 w-4 ml-1" />
                    </div>
                  </div>
                </div>

                {/* University-Specific Essays Option */}
                <div 
                  className="relative p-6 border-2 border-dashed border-primary/30 rounded-lg hover:border-primary/50 transition-colors cursor-pointer group bg-gradient-to-br from-green-50/50 to-blue-50/50"
                  onClick={() => {
                    router.push('/essay-genie/university-specific');
                    setShowNewEssayOptions(false);
                  }}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 bg-primary/10 rounded-lg group-hover:bg-primary/20 transition-colors">
                      <Target className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold">University-Specific</h3>
                  </div>
                  <p className="text-muted-foreground mb-4">
                    Targeted essay questions for specific schools and programs. We'll show you recommended universities first.
                  </p>
                  
                  <div className="space-y-3">
                    <div className="text-sm text-muted-foreground">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                        <span>Your recommended universities</span>
                      </div>
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                        <span>Recommended programs for each school</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-purple-500 rounded-full"></div>
                        <span>Or search any university manually</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-primary/20 mt-4">
                    <span className="text-xs text-muted-foreground">Browse & select</span>
                    <div className="flex items-center text-primary font-semibold group-hover:translate-x-1 transition-transform">
                      <span>Explore</span>
                      <Target className="h-4 w-4 ml-1" />
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* In Progress PIQs - Individual List */}
        {!!hasExistingEssays && (
          <PIQList
            piqs={inProgressPIQs}
            title="Your Essays in Progress"
            subtitle="Continue working on your started essays"
            badgeText={`${inProgressPIQs.length} In Progress`}
            badgeIcon={<BookOpen className="h-5 w-5 text-primary" />}
            showSearch={true}
            showAddButton={false}
            emptyStateTitle="No essays in progress"
            emptyStateDescription="Use the 'Start New Essay' button to begin writing"
          />
        )}

        {/* Loading state for PIQs */}
        {isLoadingAllPIQs && (
          <div className="flex justify-center py-12">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-muted-foreground">Loading your essays...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
