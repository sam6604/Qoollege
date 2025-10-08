"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Target,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Search,
  Star,
} from "lucide-react";
import { Input } from "@/components/ui/input";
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
import {
  getRecommendationsAction,
  getUniversitiesAction,
  getProgramsAction,
  searchUniversitiesAction,
  searchProgramsAction,
  getProgramLevelName,
  getUniversityZoneColor,
} from "@/lib/actions/essay-genie";
import type { University } from "@/lib/actions/essay-genie/get-universities";
import type { Program } from "@/lib/actions/essay-genie/get-programs";
import type { RecommendedUniversity } from "@/lib/actions/essay-genie/get-recommendations";
import toast from "react-hot-toast";

interface UniversitySpecificClientProps {
  user: {
    id: string;
    email: string;
    firstName?: string;
    lastName?: string;
    name?: string;
    isActive: boolean;
  };
}

const UniversitySpecificClient: React.FC<UniversitySpecificClientProps> = ({
  user,
}) => {
  const [selectedUniversity, setSelectedUniversity] =
    React.useState<University | null>(null);
  const [selectedProgram, setSelectedProgram] = React.useState<Program | null>(
    null
  );
  const [recommendedUniversities, setRecommendedUniversities] = React.useState<
    RecommendedUniversity[]
  >([]);
  const [searchedUniversities, setSearchedUniversities] = React.useState<
    University[]
  >([]);
  const [programs, setPrograms] = React.useState<Program[]>([]);

  const [isLoadingRecommendations, setIsLoadingRecommendations] =
    React.useState(true);
  const [isLoadingPrograms, setIsLoadingPrograms] = React.useState(false);
  const [isSearchingUniversities, setIsSearchingUniversities] =
    React.useState(false);
  const [isStarting, setIsStarting] = React.useState(false);

  const [universitySearchQuery, setUniversitySearchQuery] = React.useState("");
  const [programSearchQuery, setProgramSearchQuery] = React.useState("");
  const [openProgramSelect, setOpenProgramSelect] = React.useState(false);
  const [showUniversitySearch, setShowUniversitySearch] = React.useState(false);

  const router = useRouter();

  // Load recommendations on mount
  React.useEffect(() => {
    loadRecommendations();
  }, []);

  // Load programs when university is selected
  React.useEffect(() => {
    if (selectedUniversity) {
      loadPrograms();
    }
  }, [selectedUniversity]);

  // Search universities when query changes
  React.useEffect(() => {
    if (universitySearchQuery.trim().length >= 2) {
      searchUniversities();
    } else {
      setSearchedUniversities([]);
    }
  }, [universitySearchQuery]);

  const loadRecommendations = async () => {
    setIsLoadingRecommendations(true);
    try {
      const result = await getRecommendationsAction();

      if (
        result.success &&
        result.data.hasRecommendations &&
        result.data.recommendation
      ) {
        setRecommendedUniversities(result.data.recommendation.universities);
      }
    } catch (error) {
      console.error("Error loading recommendations:", error);
      // Don't show toast for recommendations error as it's optional
    }
    setIsLoadingRecommendations(false);
  };

  const loadPrograms = async () => {
    if (!selectedUniversity) return;

    setIsLoadingPrograms(true);
    setPrograms([]);
    setSelectedProgram(null);

    try {
      const result = await getProgramsAction({
        university_id: selectedUniversity.id,
        limit: 100, // Get more programs for selection
      });

      if (result.success) {
        setPrograms(result.data.programs);
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error("Error loading programs:", error);
      toast.error("Failed to load programs");
    }
    setIsLoadingPrograms(false);
  };

  const searchUniversities = async () => {
    setIsSearchingUniversities(true);
    try {
      const result = await searchUniversitiesAction(universitySearchQuery);

      if (result.success) {
        setSearchedUniversities(result.data);
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      console.error("Error searching universities:", error);
      setSearchedUniversities([]);
    }
    setIsSearchingUniversities(false);
  };

  const handleUniversitySelect = (
    university: University | RecommendedUniversity
  ) => {
    setSelectedUniversity(university);
    setSelectedProgram(null);
    setUniversitySearchQuery("");
    setShowUniversitySearch(false);
  };

  const handleProgramSelect = (program: Program) => {
    setSelectedProgram(program);
    setOpenProgramSelect(false);
  };

  const handleStartWriting = async () => {
    if (!selectedUniversity || !selectedProgram) return;

    setIsStarting(true);
    router.push(`/essay-genie/${selectedUniversity.id}/${selectedProgram.id}`);
  };

  const getZoneColor = (zone: string | undefined) => {
    const colorClass = getUniversityZoneColor(zone);
    switch (colorClass) {
      case "green":
        return "bg-green-100 text-green-700 border-green-200";
      case "blue":
        return "bg-blue-100 text-blue-700 border-blue-200";
      case "orange":
        return "bg-orange-100 text-orange-700 border-orange-200";
      default:
        return "bg-gray-100 text-gray-700 border-gray-200";
    }
  };

  const getZoneIcon = (zone: string | undefined) => {
    switch (zone?.toLowerCase()) {
      case "safety":
        return "🛡️";
      case "target":
      case "match":
        return "🎯";
      case "reach":
      case "stretch":
        return "🚀";
      default:
        return "🏫";
    }
  };

  return (
    <div className="min-h-[calc(100vh-5rem)]">
      <div className="py-4 px-4 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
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
              <h1 className="text-2xl font-bold">University-Specific Essays</h1>
              <p className="text-sm text-muted-foreground">
                Choose your target school and program
              </p>
            </div>
          </div>
          <Target className="h-7 w-7 text-primary" />
        </div>

        <div className="space-y-8">
          {/* Section 1: University Selection */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Select University</h2>
              {recommendedUniversities.length > 0 && (
                <Badge variant="secondary" className="text-xs">
                  <Star className="h-3 w-3 mr-1" />
                  {recommendedUniversities.length} Recommended
                </Badge>
              )}
            </div>

            {/* Loading State */}
            {isLoadingRecommendations && (
              <div className="flex items-center justify-center py-8">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                  <p className="text-sm text-muted-foreground">
                    Loading recommendations...
                  </p>
                </div>
              </div>
            )}

            {/* Recommended Universities */}
            {!isLoadingRecommendations &&
              recommendedUniversities.length > 0 && (
                <div className="mb-6">
                  <div className="grid gap-3 mb-4">
                    {recommendedUniversities.map((university) => (
                      <div
                        key={university.id}
                        className={`flex items-center justify-between p-4 rounded-lg border cursor-pointer transition-all hover:shadow-sm ${
                          selectedUniversity?.id === university.id
                            ? "bg-primary/5 border-primary ring-1 ring-primary/20"
                            : "hover:bg-muted/50 hover:border-border"
                        }`}
                        onClick={() => handleUniversitySelect(university)}
                      >
                        <div className="flex items-center gap-4 flex-1 min-w-0">
                          <div className="text-2xl">
                            {getZoneIcon(university.zone)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-medium truncate">
                              {university.name}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-sm text-muted-foreground">
                                {university.state}
                              </span>
                              {university.zone && (
                                <span
                                  className={`text-xs px-2 py-0.5 rounded-full border ${getZoneColor(university.zone)}`}
                                >
                                  {university.zone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    ))}
                  </div>

                  <div className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setShowUniversitySearch(!showUniversitySearch)
                      }
                      className="text-sm"
                    >
                      <Search className="h-4 w-4 mr-2" />
                      {showUniversitySearch
                        ? "Hide Search"
                        : "Search Other Universities"}
                    </Button>
                  </div>
                </div>
              )}

            {/* University Search */}
            {(showUniversitySearch || recommendedUniversities.length === 0) && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search for universities..."
                    value={universitySearchQuery}
                    onChange={(e) => setUniversitySearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>

                {isSearchingUniversities && (
                  <div className="text-center py-4">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mx-auto mb-1"></div>
                    <p className="text-xs text-muted-foreground">
                      Searching...
                    </p>
                  </div>
                )}

                {searchedUniversities.length > 0 && (
                  <div className="space-y-2 max-h-64 overflow-y-auto border rounded-lg p-2">
                    {searchedUniversities.map((university) => (
                      <div
                        key={university.id}
                        className={`flex items-center justify-between p-3 rounded-md cursor-pointer transition-colors ${
                          selectedUniversity?.id === university.id
                            ? "bg-primary/10 border border-primary/20"
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => handleUniversitySelect(university)}
                      >
                        <div>
                          <h4 className="font-medium text-sm">
                            {university.name}
                          </h4>
                          <p className="text-xs text-muted-foreground">
                            {university.state}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    ))}
                  </div>
                )}

                {universitySearchQuery.length >= 2 &&
                  !isSearchingUniversities &&
                  searchedUniversities.length === 0 && (
                    <div className="text-center py-4 text-sm text-muted-foreground">
                      No universities found for "{universitySearchQuery}"
                    </div>
                  )}
              </div>
            )}

            {/* No recommendations fallback */}
            {!isLoadingRecommendations &&
              recommendedUniversities.length === 0 &&
              !showUniversitySearch &&
              universitySearchQuery === "" && (
                <Card className="border-dashed">
                  <CardContent className="py-8 text-center">
                    <Target className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <h3 className="font-medium mb-2">
                      No Recommendations Found
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      We don't have university recommendations for you yet. You
                      can still search for any university.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowUniversitySearch(true)}
                    >
                      <Search className="h-4 w-4 mr-2" />
                      Search Universities
                    </Button>
                  </CardContent>
                </Card>
              )}
          </div>

          {/* Section 2: Program Selection */}
          {selectedUniversity && (
            <div className="animate-in slide-in-from-top-2 duration-300">
              <h2 className="text-lg font-semibold mb-4">Select Program</h2>

              {isLoadingPrograms ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                    <p className="text-sm text-muted-foreground">
                      Loading programs...
                    </p>
                  </div>
                </div>
              ) : programs.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="py-8 text-center">
                    <h3 className="font-medium mb-2">No Programs Found</h3>
                    <p className="text-sm text-muted-foreground">
                      This university doesn't have any programs available for
                      essay generation yet.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Programs at{" "}
                    <span className="font-medium">
                      {selectedUniversity.name}
                    </span>
                    :
                  </p>

                  <Popover
                    open={openProgramSelect}
                    onOpenChange={setOpenProgramSelect}
                  >
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openProgramSelect}
                        className="w-full justify-between h-12 text-left font-normal"
                      >
                        <span className="truncate">
                          {selectedProgram
                            ? `${selectedProgram.title} (${getProgramLevelName(selectedProgram.level)})`
                            : "Select program..."}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0" align="start">
                      <Command>
                        <CommandInput
                          placeholder="Search programs..."
                          value={programSearchQuery}
                          onValueChange={setProgramSearchQuery}
                        />
                        <CommandList>
                          <CommandEmpty>No programs found.</CommandEmpty>
                          <CommandGroup>
                            {programs
                              .filter((program) =>
                                program.title
                                  .toLowerCase()
                                  .includes(programSearchQuery.toLowerCase())
                              )
                              .map((program) => (
                                <CommandItem
                                  key={program.id}
                                  value={program.title}
                                  onSelect={() => handleProgramSelect(program)}
                                  className="cursor-pointer"
                                >
                                  <div>
                                    <div className="font-medium">
                                      {program.title}
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                      {getProgramLevelName(program.level)}
                                      {program.duration &&
                                        ` • ${program.duration}`}
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Start Button */}
          {selectedUniversity && selectedProgram && (
            <div className="flex justify-center pt-6">
              <Button
                onClick={handleStartWriting}
                disabled={isStarting}
                size="lg"
                className="px-8 py-3"
              >
                {isStarting ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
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
};

export default UniversitySpecificClient;
