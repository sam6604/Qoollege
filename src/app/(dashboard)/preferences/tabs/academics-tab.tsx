"use client";
import { Badge } from "@/components/ui/badge";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";
import { Search, X, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { tryCatch } from "@/lib/try-catch";

interface Theme {
  theme: string;
  common_titles: string[];
  description: string;
  primary_cip_codes: string[];
}

interface Major {
  value: string;
  label: string;
  theme: string; // Always present
  description: string; // Always present
  themeObj: Theme; // Always present
}

interface MajorRecommendation {
  major: string;
  reasoning: string;
}

interface AcademicsTabProps {
  preferences: PreferencesState["academics"];
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

export default function AcademicsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
}: AcademicsTabProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("explore");
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [recommendations, setRecommendations] = useState<MajorRecommendation[]>([]);
  const [displayLimit, setDisplayLimit] = useState(20);
  const [themesData, setThemesData] = useState<Theme[]>([]);
  const [majorThemeMap, setMajorThemeMap] = useState<Record<string, Theme>>({});

  const {
    data: userPreferences,
    isLoading: isFetchingPreferences,
    isError: preferencesError,
  } = useQuery({
    queryKey: ["userPreferences"],
    queryFn: async () => {
      const { data: response, error } = await tryCatch(
        fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preferences`),
      )

      if (error || !response.ok) {
        toast.error("Failed to fetch user preferences")
        throw error || new Error("Failed to fetch preferences")
      }

      const rawData = await response.json()

      // Let's try different parsing approaches
      let parsedPreferences
      if (typeof rawData === "string") {       
        try {
          parsedPreferences = JSON.parse(rawData)          

          // Check if we need to parse again
          if (typeof parsedPreferences === "string") {          
            parsedPreferences = JSON.parse(parsedPreferences)
           
          }
        } catch (error) {
          console.error("Parse error:", error)
          return []
        }
      } else {
        parsedPreferences = rawData
      }

      // Try different ways to access the data
      let majorsArray = []

      if (parsedPreferences && typeof parsedPreferences === "object") {

        // Method 1: Direct access
        if (parsedPreferences.academics && parsedPreferences.academics.major) {
          majorsArray = parsedPreferences.academics.major
        }
        // Method 2: Bracket access
        else if (parsedPreferences["academics"] && parsedPreferences["academics"]["major"]) {
          majorsArray = parsedPreferences["academics"]["major"]
        }
        // Method 3: Check all properties
        else {
          for (const key in parsedPreferences) {
            if (key === "academics" || key.toLowerCase().includes("academic")) {
              const academicsData = parsedPreferences[key]
              if (academicsData && academicsData.major) {
                majorsArray = academicsData.major
                break
              }
            }
          }
        }
      }
      return majorsArray || []
    },
  })

  const { data: themes = [], isLoading: isFetchingThemes } = useQuery({
    queryKey: ["themes"],
    queryFn: async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/utils/themes`
        );
        if (!response.ok) {
          toast.error("Failed to fetch themes");
        }
        const themesData = await response.json();

        setThemesData(themesData || []);

        // Create a mapping of major names to themes for quick lookup
        const themeMap: Record<string, Theme> = {};
        themesData.forEach((theme: any) => {
          if (theme.common_titles) {
            theme.common_titles.forEach((title: any) => {
              themeMap[title.toLowerCase()] = theme;
            });
          }
        });
        setMajorThemeMap(themeMap);

        return themesData || [];
      } catch (error) {
        console.error("Failed to fetch themes:", error);
        return [];
      }
    },
  });

  const { data: majorOptions = [], isLoading: isFetchingMajors } = useQuery({
    queryKey: ["majors"],
    queryFn: async () => {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/utils/themes`)

      if (!response.ok) {
        toast.error("Failed to fetch major options");
      }

      const themes = await response.json();

      // Validate themes data structure
      if (!Array.isArray(themes)) {
        console.error("Invalid themes data format:", themes)
        toast.error("Received invalid major options data. Please refresh the page.")
        throw new Error("Invalid data format")
      }

      setThemesData(themes);

      // Create theme map for quick lookup
      const themeMap: Record<string, Theme> = {}
      themes.forEach((theme: any) => {
        if (theme.common_titles) {
          theme.common_titles.forEach((title: any) => {
            themeMap[title.toLowerCase()] = theme
          })
        }
      })
      setMajorThemeMap(themeMap)

      // Extract all majors from the themes and flatten them into a single array
      const majors = themes
        .flatMap((theme: any) => {
          if (!theme || typeof theme !== "object") {
            console.warn("Invalid theme object:", theme)
            return []
          }

          const commonTitles = Array.isArray(theme.common_titles) ? theme.common_titles : []

          return commonTitles.map((major: any) => ({
            value: String(major || "")
              .toLowerCase()
              .replace(/\s+/g, "-"),
            label: String(major || "Unknown Major"),
            theme: String(theme.theme || "Uncategorized"),
            description: String(theme.description || ""),
            themeObj: theme,
          }))
        })
        .filter((major) => major.label !== "Unknown Major")
        .sort((a: any, b: any) => a.label.localeCompare(b.label))

      // Add theme names as majors
      const themeAsMajors = themes
        .filter((theme: any) => theme && typeof theme === "object" && theme.theme)
        .map((theme: any) => ({
          value: `${String(theme.theme || "")
            .toLowerCase()
            .replace(/\s+/g, "-")}`,
          label: String(theme.theme || "Unknown Theme"),
          theme: String(theme.theme || "Unknown Theme"),
          description: String(theme.description || ""),
          themeObj: theme,
        }))
        .filter((theme) => theme.label !== "Unknown Theme")

      return [...majors, ...themeAsMajors]
    },
    retry: (failureCount, error) => {
      if (error.message.includes("session has expired") || error.message.includes("permission")) {
        return false
      }
      return failureCount < 3
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  })

  const [hasInitialLoad, setHasInitialLoad] = useState(false)
  const [hasSelChanges, setHasSelChanges] = useState(false)
  const queryClient = useQueryClient()

  // Fixed useEffect for setting initial selected majors
  useEffect(() => {
    if (userPreferences && majorOptions.length > 0 && !hasInitialLoad) {

      // Create a more flexible matching system
      const preselectedMajors: string[] = []

      userPreferences.forEach((apiValue: string) => {
        // Try exact match first
        let matchedMajor = majorOptions.find((major) => major.value === apiValue)

        // If no exact match, try matching by label (case-insensitive)
        if (!matchedMajor) {
          matchedMajor = majorOptions.find(
            (major) =>
              major.label.toLowerCase().replace(/\s+/g, "-") === apiValue ||
              major.label.toLowerCase() === apiValue.replace(/-/g, " ") ||
              major.value.toLowerCase() === apiValue.toLowerCase(),
          )
        }

        // If still no match, try partial matching
        if (!matchedMajor) {
          matchedMajor = majorOptions.find(
            (major) =>
              major.label.toLowerCase().includes(apiValue.replace(/-/g, " ")) ||
              apiValue.replace(/-/g, " ").includes(major.label.toLowerCase()),
          )
        }

        if (matchedMajor) {
          preselectedMajors.push(matchedMajor.value)
        } else {
          console.warn(`Could not match API value "${apiValue}" to any major option`)
        }
      })

      setSelectedMajors(preselectedMajors)
      setHasInitialLoad(true)
    }
  }, [userPreferences, majorOptions, hasInitialLoad])

  // Track changes after the initial load
  useEffect(() => {
    if (hasInitialLoad && userPreferences) {
      const currentApiValues = selectedMajors.map((selectedValue) => {
        const major = majorOptions.find((m) => m.value === selectedValue)
        return major ? major.value : selectedValue
      })

      const hasMajorChanged = JSON.stringify(currentApiValues.sort()) !== JSON.stringify(userPreferences.sort())

      setHasSelChanges(hasMajorChanged)
    }
  }, [selectedMajors, userPreferences, hasInitialLoad, majorOptions])

  const updatePreferencesMutation = useMutation({
    mutationFn: async (updatedMajors: string[]) => {

      // Update local state immediately for UI responsiveness
      setSelectedMajors(updatedMajors)
      updatePreferences("academics", "major", updatedMajors)

      // Prepare the request body exactly as shown in your curl example
      const requestBody = JSON.stringify({
        academics: {
          major: updatedMajors,
        },
      })

      // Make immediate API call to persist changes
      try {
        const { data: response, error } = await tryCatch(
          fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preference`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody), // Double stringify as per API requirement
          }),
        )

        if (error || !response.ok) {
          console.error("API call failed:", error)
          // Revert local state if API call fails
          setSelectedMajors(selectedMajors)
          toast.error("Failed to save major preferences")
          throw error || new Error("Failed to save preferences")
        }

        const responseData = await response.json()

        // Invalidate and refetch the preferences to ensure consistency
        queryClient.invalidateQueries({ queryKey: ["userPreferences"] })

        toast.success("Major preferences updated successfully")
        return updatedMajors
      } catch (error) {
        console.error("Error in mutation:", error)
        // Revert local state on error
        setSelectedMajors(selectedMajors)
        throw error
      }
    },
    onError: (error) => {
      console.error("Failed to update major preferences:", error)
      toast.error("Failed to update major preferences")
    },
  })

  const toggleMajor = (major: Major) => {
    const updatedMajors = selectedMajors.includes(major.value)
      ? selectedMajors.filter((m) => m !== major.value)
      : [...selectedMajors, major.value]

    updatePreferencesMutation.mutate(updatedMajors)
  }

  const addRecommendedMajor = (majorName: string) => {
    const major = majorOptions.find((m) => m.label.toLowerCase() === majorName.toLowerCase())

    if (major && !selectedMajors.includes(major.value)) {
      const updatedMajors = [...selectedMajors, major.value]
      updatePreferencesMutation.mutate(updatedMajors)
      toast.success(`Added ${major.label} to your selected majors`)
    } else if (!major) {
      toast.error(`Could not find ${majorName} in available majors`)
    }
  }

  const getAIRecommendations = async () => {
    setIsLoadingRecommendations(true)
    try {
      const { data: response, error } = await tryCatch(
        fetchWithAuth(`/api/major-suggestion`, {
          method: "POST",
        }),
      )

      if (error) {
        throw error
      }

      const res = await response.json()

      if (!response.ok) {
        toast.error("Failed to get major recommendations")
        return
      }

      setRecommendations(res.recommendations || [])
      setActiveTab("recommended")
      toast.success("AI has suggested majors based on your profile!")
    } catch (error) {
      toast.error("Failed to get recommendations. Please try again.")
      console.error(error)
    } finally {
      setIsLoadingRecommendations(false)
    }
  }

  const filteredMajors = searchTerm
    ? majorOptions.filter((major) => {
        const lowerCaseSearchTerm = searchTerm.toLowerCase()
        const matchesLabel = major.label.toLowerCase().includes(lowerCaseSearchTerm);
        const matchesThemeName = major.themeObj.theme.toLowerCase().includes(lowerCaseSearchTerm);
        const matchesDescription = major.themeObj.description.toLowerCase().includes(lowerCaseSearchTerm);
        const matchesCommonTitles = major.themeObj.common_titles.some((title: any) =>
          title.toLowerCase().includes(lowerCaseSearchTerm),
        );

        return (
          (matchesLabel || matchesThemeName || matchesDescription || matchesCommonTitles) &&
          !selectedMajors.includes(major.value)
        );
      })
    : majorOptions.filter((major) => !selectedMajors.includes(major.value))

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Academic Interests</h2>
        <Button className="rounded-full" onClick={onSave} disabled={!hasSelChanges || isSaving}>
          {isSaving ? (
            <span className="flex items-center gap-2">
              <Loader className="size-4" /> Saving...
            </span>
          ) : hasChanges ? (
            "Save & Next"
          ) : (
            "Saved"
          )}
        </Button>
      </div>

      <div className="w-full max-w-3xl">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="explore">Explore Majors</TabsTrigger>
            <TabsTrigger value="recommended" disabled={recommendations.length === 0 && !isLoadingRecommendations}>
              AI Recommended
              {recommendations.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {recommendations.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="explore" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  type="text"
                  placeholder="Search majors"
                  className="pl-9 w-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {recommendations.length === 0 && (
                <Button
                  onClick={getAIRecommendations}
                  className="bg-primary hover:bg-primary/90 whitespace-nowrap rounded-md"
                  disabled={isLoadingRecommendations}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {isLoadingRecommendations ? "Getting..." : "Get Recommendations"}
                </Button>
              )}
            </div>

            {selectedMajors.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Selected Majors</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedMajors.map((majorValue, index) => {
                    const major = majorOptions.find((m) => m.value === majorValue)
                    if (!major) return null

                    return (
                      <TooltipProvider key={`selected-${major.value}-${index}`}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="outline"
                              onClick={() => toggleMajor(major)}
                              className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-primary text-primary-foreground hover:text-primary-foreground hover:bg-main/90 border-transparent"
                              disabled={updatePreferencesMutation.isPending}
                            >
                              {major.label} <X className="ml-2 h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="w-80 p-4 bg-white shadow-lg rounded-lg border">
                            <div className="space-y-2">
                              <h4 className="font-semibold text-base">{major.theme}</h4>
                              {major.themeObj && major.themeObj.common_titles && (
                                <div>
                                  <p className="text-sm font-medium text-gray-600">Common titles: </p>
                                  <p className="text-sm">{major.themeObj.common_titles.join(", ")}</p>
                                </div>
                              )}
                              <p className="text-sm text-gray-600">{major.description || ""}</p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )
                  })}
                </div>
              </div>
            )}

            {isFetchingMajors || isFetchingPreferences || isFetchingThemes ? (
              <div className="flex items-center justify-center py-4">
                <Loader />
                <span className="ml-2 text-sm text-muted-foreground">Loading majors...</span>
              </div>
            ) : (
              <>
                {filteredMajors.length > 0 ? (
                  <>
                    <h3 className="text-lg font-medium">Explore Majors</h3>
                    <div className="flex flex-wrap gap-2">
                      {filteredMajors.slice(0, displayLimit).map((major, index) => (
                        <TooltipProvider key={`available-${major.value}-${index}`}>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                onClick={() => toggleMajor(major)}
                                className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                                disabled={updatePreferencesMutation.isPending}
                              >
                                {major.label} <Plus className="ml-2 h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="w-80 p-4 bg-white shadow-lg rounded-lg border">
                              <div className="space-y-2">
                                <h4 className="font-semibold text-base">{major.theme}</h4>
                                {major.themeObj && major.themeObj.common_titles && (
                                  <div>
                                    <p className="text-sm font-medium text-gray-600">Common titles: </p>
                                    <p className="text-sm">{major.themeObj.common_titles.join(", ")}</p>
                                  </div>
                                )}
                                <p className="text-sm text-gray-600">{major.description || ""}</p>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      ))}
                    </div>
                    {filteredMajors.length > displayLimit && (
                      <div className="text-center mt-4">
                        <Button
                          variant="outline"
                          onClick={() => setDisplayLimit((prev) => prev + 20)}
                          className="w-full sm:w-auto"
                        >
                          Show More Majors ({filteredMajors.length - displayLimit} remaining)
                        </Button>
                      </div>
                    )}
                  </>
                ) : !searchTerm ? (
                  <p className="text-gray-500 text-sm text-center py-4">All available majors have been selected.</p>
                ) : (
                  <p className="text-gray-500 text-sm text-center py-4">No majors found with this keyword.</p>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="recommended" className="space-y-4 pt-4">
            {isLoadingRecommendations ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader className="h-8 w-8" />
                <span className="mt-4 text-sm text-muted-foreground">
                  Analyzing your profile to find the perfect majors...
                </span>
              </div>
            ) : recommendations.length > 0 ? (
              <div className="space-y-4">
                {recommendations.map((rec, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center">
                        <Sparkles className="h-4 w-4 text-primary mr-2" />
                        <h3 className="font-medium text-base">{rec.major}</h3>
                      </div>
                      {selectedMajors.includes(
                        majorOptions.find((m) => m.label.toLowerCase() === rec.major.toLowerCase())?.value || "",
                      ) ? (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">Already Added</span>
                      ) : (
                        <Button
                          onClick={() => addRecommendedMajor(rec.major)}
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-full border-primary text-primary hover:bg-primary/10 hover:text-primary"
                          disabled={updatePreferencesMutation.isPending}
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Add
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">{rec.reasoning}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground mb-4">
                  Click the button below to receive personalized major suggestions.
                </p>
                <Button
                  onClick={getAIRecommendations}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground"
                  disabled={isLoadingRecommendations}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Get Recommendations
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
