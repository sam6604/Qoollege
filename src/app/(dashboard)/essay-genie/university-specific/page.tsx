"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Target, Sparkles, ChevronRight, ChevronDown } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { tryCatch } from "@/lib/try-catch";
import LoadingAnimation from "@/components/essay-genie/loading-animation";
import UniversityProgramSelector from "@/components/essay-genie/university-program-select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useQuery } from "@tanstack/react-query";
import { RecommendationResponse } from "@/types/recommendation";
import { useSession } from "next-auth/react";

interface University {
  id: string;
  name: string;
  state: string;
  classification?: string | null;
  user_score?: number;
}

interface Program {
  id: string;
  name: string;
  designation: string;
}

export default function UniversitySpecificPage() {
  const [selectedUniversityId, setSelectedUniversityId] = useState<string | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null);
  const [selectedUniversity, setSelectedUniversity] = useState<{ id: string; name: string } | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [openProgram, setOpenProgram] = useState(false);

  const router = useRouter();
  const { data: session } = useSession();

  // Fetch recommended universities
  const { data: recommendationData, isLoading: isRecommendationDataLoading, error: recommendationError } = useQuery({
    queryKey: ['recommendations-latest'],
    queryFn: async () => {
      console.log('🚀 QueryFn called!');
      if (!session?.user?.isActive) {
        console.log('❌ User not active, returning null');
        return null;
      }
      console.log('✅ User is active:', session.user.isActive);
      console.log('🔑 Backend token exists:', !!session?.backendToken);
      
      try {
        console.log('📡 Making API call...');
        const { data, error } = await tryCatch(
          fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/get-latest-recommendation`,
            { method: "GET" },
            session.backendToken
          )
        );
        
        if (error) {
          console.log('❌ API Error:', error);
          throw error;
        }
        
        console.log('✅ API Response received');
        const result: RecommendationResponse = await data.json();
        console.log('📊 Parsed JSON Result:', result);
        return result;
      } catch (err) {
        console.log('💥 QueryFn error:', err);
        throw err;
      }
    },
    enabled: !!session?.backendToken && !!session?.user?.isActive,
    retry: 1,
  });

  // Fetch programs for selected university
  const { data: programs = [], isLoading: isProgramsLoading } = useQuery({
    queryKey: ['university-programs', selectedUniversityId],
    queryFn: async () => {
      if (!selectedUniversityId) return [];
      const { data, error } = await tryCatch(
        fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${selectedUniversityId}`)
      );
      if (error) throw error;
      const result = await data.json();
      return result.programs || [];
    },
    enabled: !!selectedUniversityId,
  });

  useEffect(() => {
    if (!localStorage.getItem("essay_genie_terms_acceptance")) {
      router.push("/essay-genie");
    }
  }, [router]);

  const handleUniversitySelect = (university: University) => {
    setSelectedUniversityId(university.id);
    setSelectedProgram(null);
  };

  const handleProgramSelect = (program: Program) => {
    setSelectedProgram(program);
  };

  const handleStart = async () => {
    if (!selectedUniversityId || !selectedProgram?.id) return;
    setIsStarting(true);
    router.push(`/essay-genie/${selectedUniversityId}/${selectedProgram.id}`);
  };

  const handleFallbackStart = async () => {
    if (!selectedUniversity?.id || !selectedProgram?.id) return;
    setIsStarting(true);
    router.push(`/essay-genie/${selectedUniversity.id}/${selectedProgram.id}`);
  };

  // Debug logging
  console.log('Session:', session);
  console.log('Raw recommendation data:', recommendationData);
  console.log('Recommendations array:', recommendationData?.recommendations);
  console.log('Query loading:', isRecommendationDataLoading);
  console.log('Query error:', recommendationError);
  console.log('Query enabled conditions:', {
    hasUserId: !!session?.user?.id,
    userIsActive: !!session?.user?.isActive,
    hasBackendToken: !!session?.backendToken,
    enabled: !!session?.backendToken && !!session?.user?.isActive
  });
  console.log('Session.user details:', session?.user);
  console.log('Session.user.id:', session?.user?.id);
  console.log('Session.user.sub:', session?.user?.sub);
  
  // Transform recommendations into universities
  const recommendedUniversities = recommendationData?.recommendations?.map(rec => ({
    id: rec.university_id,
    name: rec.extra_data?.name || 'Unknown University',
    state: rec.extra_data?.state || '',
    classification: rec.classification,
    user_score: rec.user_score
  })) || [];
  
  console.log('Transformed universities:', recommendedUniversities);
  
  const selectedUniv = recommendedUniversities.find(u => u.id === selectedUniversityId);

  if (isRecommendationDataLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingAnimation size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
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
              <h1 className="text-xl font-bold">University-Specific Essays</h1>
              <p className="text-xs text-muted-foreground">Choose your target school and program</p>
            </div>
          </div>
          <Target className="h-6 w-6 text-primary" />
        </div>

        <div className="space-y-6">
          {/* Section 1: University Selection */}
          <div>
            {/* Recommended Universities List */}
            {recommendedUniversities.length > 0 && (
                <div className="space-y-2 mb-6">
                  {recommendedUniversities.map((university) => {
                    const getClassificationColor = (classification: string | null | undefined) => {
                      switch(classification?.toLowerCase()) {
                        case 'safe': return 'bg-green-100 text-green-700 border-green-200';
                        case 'target': return 'bg-blue-100 text-blue-700 border-blue-200';
                        case 'reach': return 'bg-orange-100 text-orange-700 border-orange-200';
                        default: return 'bg-gray-100 text-gray-700 border-gray-200';
                      }
                    };

                    return (
                      <div
                        key={university.id}
                        className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition-all ${
                          selectedUniversityId === university.id 
                            ? 'bg-primary/5 border-primary' 
                            : 'hover:bg-muted/50'
                        }`}
                        onClick={() => handleUniversitySelect(university)}
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium text-sm truncate">{university.name}</h4>
                          </div>
                          <div className="text-xs text-muted-foreground shrink-0">
                            {university.state}
                          </div>
                          {university.classification && (
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`text-xs px-2 py-1 rounded-full border ${getClassificationColor(university.classification)}`}>
                                {university.classification}
                              </span>
                            </div>
                          )}
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 ml-2" />
                      </div>
                    );
                  })}
              </div>
            )}

            {/* University Dropdown - Always visible */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Search for any university:</label>
              <UniversityProgramSelector
                selectedUniversity={selectedUniversity}
                selectedProgram={null}
                onUniversitySelect={(university) => {
                  setSelectedUniversity(university);
                  setSelectedUniversityId(university?.id || null);
                  setSelectedProgram(null);
                }}
                onProgramSelect={() => {}}
                showProgramSelector={false}
              />
            </div>

            {/* No recommendations fallback */}
            {recommendedUniversities.length === 0 && (
              <Card className="border-dashed mb-4">
                <CardContent className="py-6 text-center">
                  <Target className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No recommendations found. Use the search above to find universities.</p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Section 2: Program Selection - Only shows after university is selected */}
          {selectedUniversityId && (
            <div className="animate-in slide-in-from-top-2 duration-300">
              <h2 className="text-lg font-semibold mb-4">Select Program</h2>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Programs at {selectedUniv?.name || selectedUniversity?.name}:
                </label>
                
                {isProgramsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <LoadingAnimation size="sm" />
                  </div>
                ) : programs.length === 0 ? (
                  <Card className="border-dashed">
                    <CardContent className="py-6 text-center">
                      <h3 className="font-medium mb-1">No programs found</h3>
                      <p className="text-sm text-muted-foreground">
                        This university might not have essay-specific programs yet
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <Popover open={openProgram} onOpenChange={setOpenProgram}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openProgram}
                        className="w-full justify-between h-12 text-left font-normal border hover:border-ring focus:border-ring transition-colors rounded-sm"
                      >
                        <span className="truncate">
                          {selectedProgram && selectedProgram.name
                            ? selectedProgram.designation
                              ? `${selectedProgram.name} (${selectedProgram.designation})`
                              : selectedProgram.name
                            : "Select program..."}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search programs..." />
                        <CommandList>
                          <CommandEmpty>No programs found.</CommandEmpty>
                          <CommandGroup>
                            {programs
                              .filter(
                                (program: any) =>
                                  program.id !== undefined && program.id !== null
                              )
                              .map((program: any, idx: number) => (
                                <CommandItem
                                  key={`${program.id}-${idx}`}
                                  value={`${program.title} (${program.designation})`}
                                  onSelect={() => {
                                    handleProgramSelect({
                                      id: program.id,
                                      name: program.title,
                                      designation: program.designation,
                                    });
                                    setOpenProgram(false);
                                  }}
                                  className="cursor-pointer"
                                >
                                  <div>
                                    <div className="font-medium">{program.title}</div>
                                    <div className="text-sm text-muted-foreground">
                                      {program.designation}
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
          )}

          {/* Section 3: Continue Button - Only shows after both selections */}
          {selectedUniversityId && selectedProgram && (
            <div className="flex justify-center pt-4">
              <Button
                onClick={selectedUniv ? handleStart : handleFallbackStart}
                disabled={isStarting}
                className="px-8 py-3"
                size="lg"
              >
                {isStarting ? (
                  <div className="flex items-center gap-2">
                    <LoadingAnimation size="sm" />
                    <span>Starting...</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    <span>Start Writing Essays</span>
                  </div>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}