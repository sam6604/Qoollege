"use client";

import { Search, X, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import OnboardingCard from "@/components/onboarding/card";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import Loader from "@/components/ui/loader";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { PreferencesState } from "@/types/preferences";
import { Badge } from "@/components/ui/badge";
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
  theme: string;
  description: string;
  themeObj?: Theme;
}

interface MajorRecommendation {
  major: string;
  reasoning: string;
}

interface MajorProps {
  preferences?: PreferencesState["academics"];
  onComplete: () => void;
  onBack: () => void;
}

export default function Major({ preferences, onComplete, onBack }: MajorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("explore");
  const [isLoadingRecommendations, setIsLoadingRecommendations] =
    useState(false);
  const [recommendations, setRecommendations] = useState<MajorRecommendation[]>(
    []
  );
  const [themesData, setThemesData] = useState<Theme[]>([]);
  const [displayLimit, setDisplayLimit] = useState(20);

  const {
    data: userPreferences,
    isLoading: isFetchingPreferences,
    isError: preferencesError,
    error: preferencesErrorDetails,
  } = useQuery({
    queryKey: ["userPreferences"],
    queryFn: async () => {
      let response;
      
      try {
        response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preferences`
        );
      } catch (fetchError) {
        console.error("Network error fetching user preferences:", fetchError);
        toast.error("Unable to connect to the server. Please check your internet connection and try again.");
        throw fetchError; // Still throw for React Query state management
      }
  
      if (!response.ok) {
        const status = response.status;
        console.error(`HTTP error fetching user preferences: ${status}`);
  
        let userMessage;
        switch (status) {
          case 401:
            userMessage = "Your session has expired. Please sign in again.";
            break;
          case 403:
            userMessage = "You don't have permission to access your preferences.";
            break;
          case 404:
            // 404 might be normal for new users with no preferences
            console.log("No user preferences found - returning empty array");
            return [];
          case 429:
            userMessage = "Too many requests. Please wait a moment and try again.";
            break;
          case 500:
            userMessage = "Server error while loading your preferences. Please try again.";
            break;
          case 502:
          case 503:
          case 504:
            userMessage = "Service temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            userMessage = "Failed to load your preferences. Please try again.";
        }
  
        toast.error(userMessage);
        throw new Error(userMessage);
      }
  
      const rawData = await response.json();
      const parsedData = typeof rawData === "string" ? JSON.parse(rawData) : rawData;
  
      // Validate data structure and return safe default
      if (!parsedData || typeof parsedData !== "object") {
        console.warn("Invalid preferences data format:", parsedData);
        toast.error("Received invalid preferences data. Please refresh the page.");
        return [];
      }
  
      return parsedData?.academics?.major || [];
    },
    retry: (failureCount, error) => {
      // Don't retry on auth errors or client errors (4xx)
      if (error.message.includes("session has expired") || 
          error.message.includes("permission")) {
        return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    
  });
  
  const { 
    data: majorOptions = [], 
    isLoading: isFetchingMajors,
    isError: majorsError,
    error: majorsErrorDetails 
  } = useQuery({
    queryKey: ["majors"],
    queryFn: async () => {
      let response;
      
      try {
        response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/utils/themes`
        );
      } catch (fetchError) {
        console.error("Network error fetching major options:", fetchError);
        toast.error("Unable to connect to the server. Please check your internet connection and try again.");
        throw fetchError;
      }
  
      if (!response.ok) {
        const status = response.status;
        console.error(`HTTP error fetching major options: ${status}`);
  
        let userMessage;
        switch (status) {
          case 401:
            userMessage = "Your session has expired. Please sign in again.";
            break;
          case 403:
            userMessage = "You don't have permission to access major options.";
            break;
          case 404:
            userMessage = "Major options not found. Please contact support.";
            break;
          case 429:
            userMessage = "Too many requests. Please wait a moment and try again.";
            break;
          case 500:
            userMessage = "Server error while loading major options. Please try again.";
            break;
          case 502:
          case 503:
          case 504:
            userMessage = "Service temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            userMessage = "Failed to load major options. Please try again.";
        }
  
        toast.error(userMessage);
        throw new Error(userMessage);
      }
  
      const themes = await response.json();
      
      // Validate themes data structure
      if (!Array.isArray(themes)) {
        console.error("Invalid themes data format:", themes);
        toast.error("Received invalid major options data. Please refresh the page.");
        throw new Error("Invalid data format");
      }
  
      setThemesData(themes);
  
      // Extract all majors from the themes and flatten them into a single array
      const majors = themes
        .flatMap((theme: any) => {
          if (!theme || typeof theme !== "object") {
            console.warn("Invalid theme object:", theme);
            return [];
          }
          
          const commonTitles = Array.isArray(theme.common_titles) ? theme.common_titles : [];
          
          return commonTitles.map((major: any) => ({
            value: String(major || "").toLowerCase().replace(/\s+/g, "-"),
            label: String(major || "Unknown Major"),
            theme: String(theme.theme || "Uncategorized"),
            description: String(theme.description || ""),
            themeObj: theme,
          }));
        })
        .filter(major => major.label !== "Unknown Major")
        .sort((a: any, b: any) => a.label.localeCompare(b.label));
  
      // Add theme names as majors with a prefix to avoid key conflicts
      const themeAsMajors = themes
        .filter((theme: any) => theme && typeof theme === "object" && theme.theme)
        .map((theme: any) => ({
          value: `theme-${String(theme.theme || "").toLowerCase().replace(/\s+/g, "-")}`,
          label: String(theme.theme || "Unknown Theme"),
          theme: String(theme.theme || "Unknown Theme"),
          description: String(theme.description || ""),
          themeObj: theme,
        }))
        .filter(theme => theme.label !== "Unknown Theme");
  
      return [...majors, ...themeAsMajors];
    },
    retry: (failureCount, error) => {
      if (error.message.includes("session has expired") || 
          error.message.includes("permission")) {
        return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    
  });
  
  // Optional: You can also handle errors in your component JSX
  if (preferencesError) {
    // You could show a custom error UI here instead of just relying on toasts
    console.log("Preferences failed to load:", preferencesErrorDetails);
  }
  
  if (majorsError) {
    // You could show a custom error UI here instead of just relying on toasts
    console.log("Majors failed to load:", majorsErrorDetails);
  }

  useEffect(() => {
    if (userPreferences && majorOptions.length > 0) {
      const preselectedMajors = majorOptions
        .filter((major) => userPreferences.includes(major.value))
        .map((major) => major.value);

      setSelectedMajors(preselectedMajors);
    }
  }, [userPreferences, majorOptions]);

  const updatePreferencesMutation = useMutation({
    mutationFn: async (updatedMajors: string[]) => {
      const updatedPreferences = {
        academics: { major: updatedMajors },
      };

      const { data: response, error } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preference`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatedPreferences),
          }
        )
      );

      if (error) {
        console.error("Failed to update preferences:", error);
        throw new Error("Failed to update preferences");
      }

      const res = await response.json();
      console.log(res);
      if (!response.ok) {
        throw new Error("Failed to update preferences");
      }
    },
    onSuccess: (_, updatedMajors) => {
      toast.success("Major preferences updated!");
      setSelectedMajors(updatedMajors);
    },
    onError: () => {
      toast.error("Failed to update preferences. Please contact support & try again.");
    },
  });

  const toggleMajor = (major: Major) => {
    const updatedMajors = selectedMajors.includes(major.value)
      ? selectedMajors.filter((m) => m !== major.value)
      : [...selectedMajors, major.value];

    updatePreferencesMutation.mutate(updatedMajors);
  };

  const addRecommendedMajor = (majorName: string) => {
    // Find the major in the options list
    const major = majorOptions.find(
      (m) => m.label.toLowerCase() === majorName.toLowerCase()
    );

    if (major && !selectedMajors.includes(major.value)) {
      const updatedMajors = [...selectedMajors, major.value];
      updatePreferencesMutation.mutate(updatedMajors);
      toast.success(`Added ${major.label} to your selected majors`);
    } else if (!major) {
      toast.error(`Could not find ${majorName} in available majors`);
    }
  };

  const getAIRecommendations = async () => {
    setIsLoadingRecommendations(true);
    try {
      const { data: response, error } = await tryCatch(
        fetchWithAuth(`/api/major-suggestion`, {
          method: "POST",
        })
      );

      if (error) {
        throw error;
      }

      if (!response.ok) {
        throw new Error("Failed to get major recommendations");
      }

      const data = await response.json();
      setRecommendations(data.recommendations || []);
      setActiveTab("recommended");
      toast.success("AI has suggested majors based on your profile!");
    } catch (error) {
      toast.error("Failed to get recommendations. Please contact support & try again.");
      console.error(error);
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  const filteredMajors = searchTerm
    ? majorOptions.filter((major) => {
        const lowerCaseSearchTerm = searchTerm.toLowerCase();
        const matchesLabel = major.label
          .toLowerCase()
          .includes(lowerCaseSearchTerm);
        const matchesTheme = major.themeObj?.theme
          .toLowerCase()
          .includes(lowerCaseSearchTerm);
        const matchesDescription = major.themeObj?.description
          .toLowerCase()
          .includes(lowerCaseSearchTerm);
        const matchesCommonTitles = major.themeObj?.common_titles.some(
          (title: any) => title.toLowerCase().includes(lowerCaseSearchTerm)
        );
        return (
          (matchesLabel ||
            matchesTheme ||
            matchesDescription ||
            matchesCommonTitles) &&
          !selectedMajors.includes(major.value)
        );
      })
    : majorOptions.filter((major) => !selectedMajors.includes(major.value));

  // Get only the first 20 majors for display
  const displayMajors = filteredMajors.slice(0, displayLimit);

  // Filter out selected themes and apply search term to themes
  const availableThemes = themesData.filter(
    (theme) =>
      !selectedMajors.includes(
        `theme-${theme.theme.toLowerCase().replace(/\s+/g, "-")}`
      ) &&
      (!searchTerm ||
        theme.theme.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <OnboardingCard
      heading="Majors"
      subHeading="Tell us about your preferred majors"
      onNext={onComplete}
      onBack={onBack}
      isLoading={
        isFetchingMajors ||
        isFetchingPreferences ||
        updatePreferencesMutation.isPending
      }
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Selected Majors Section */}
        {selectedMajors.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Majors</h3>
            <div className="flex flex-wrap gap-2">
              {selectedMajors.map((majorValue, i) => {
                const major = majorOptions.find((m) => m.value === majorValue);
                return (
                  major && (
                    <TooltipProvider key={major.value}>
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
                            <h4 className="font-semibold text-base">
                              {major.theme}
                            </h4>
                            <div>
                              <p className="text-sm font-medium text-gray-600">
                                Common titles:{" "}
                              </p>
                              <p className="text-sm">
                                {major.themeObj && major.themeObj.common_titles
                                  ? major.themeObj.common_titles.join(", ")
                                  : major.label}
                              </p>
                            </div>
                            <p className="text-sm text-gray-600">
                              {major.description || ""}
                            </p>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )
                );
              })}
            </div>
          </div>
        )}

        {/* Tabs for Explore and Recommended */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="explore">Explore Majors</TabsTrigger>
            <TabsTrigger
              value="recommended"
              disabled={
                recommendations.length === 0 && !isLoadingRecommendations
              }
            >
              AI Recommended
              {recommendations.length > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {recommendations.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="explore" className="space-y-4">
            {/* Search and Button Row - Only show button if no recommendations yet */}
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

              {/* Only show the button if there are no recommendations yet */}
              {recommendations.length === 0 && (
                <Button
                  onClick={getAIRecommendations}
                  className="bg-primary hover:bg-main/90 whitespace-nowrap"
                  disabled={isLoadingRecommendations}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {isLoadingRecommendations
                    ? "Getting..."
                    : "Get Recommendations"}
                </Button>
              )}
            </div>

            {/* Loading State */}
            {isFetchingMajors || isFetchingPreferences ? (
              <div className="flex items-center justify-center py-4">
                <Loader />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading majors...
                </span>
              </div>
            ) : (
              <>
                {/* Available Majors */}
                {displayMajors.length > 0 || availableThemes.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {availableThemes.map((theme) => (
                      <TooltipProvider key={`theme-${theme.theme}`}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="outline"
                              className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                              onClick={() => {
                                // Create a major object for the theme with a prefix to avoid key conflicts
                                const themeMajor: Major = {
                                  value: `theme-${theme.theme
                                    .toLowerCase()
                                    .replace(/\s+/g, "-")}`,
                                  label: theme.theme,
                                  theme: theme.theme,
                                  description: theme.description || "",
                                  themeObj: theme,
                                };
                                toggleMajor(themeMajor);
                              }}
                              disabled={updatePreferencesMutation.isPending}
                            >
                              {theme.theme} <Plus className="ml-2 h-4 w-4" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent className="w-80 p-4 bg-white shadow-lg rounded-lg border">
                            <div className="space-y-2">
                              <h4 className="font-semibold text-base">
                                {theme.theme}
                              </h4>
                              <div>
                                <p className="text-sm font-medium text-gray-600">
                                  Common titles:{" "}
                                </p>
                                <p className="text-sm">
                                  {(theme.common_titles || []).join(", ")}
                                </p>
                              </div>
                              <p className="text-sm text-gray-600">
                                {theme.description || ""}
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ))}
                    {displayMajors.map((major) => (
                      <TooltipProvider key={major.value}>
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
                              <h4 className="font-semibold text-base">
                                {major.theme}
                              </h4>
                              <div>
                                <p className="text-sm font-medium text-gray-600">
                                  Common titles:{" "}
                                </p>
                                <p className="text-sm">
                                  {major.themeObj &&
                                  major.themeObj.common_titles
                                    ? major.themeObj.common_titles.join(", ")
                                    : major.label}
                                </p>
                              </div>
                              <p className="text-sm text-gray-600">
                                {major.description || ""}
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ))}
                  </div>
                ) : !searchTerm ? (
                  <p className="text-gray-500 text-sm text-center py-4">
                    All available majors have been selected.
                  </p>
                ) : (
                  <p className="text-gray-500 text-sm text-center py-4">
                    No majors found with this keyword.
                  </p>
                )}
                {filteredMajors.length > displayLimit && (
                  <div className="text-center mt-4">
                    <Button
                      variant="outline"
                      onClick={() => setDisplayLimit((prev) => prev + 20)}
                      className="w-full sm:w-auto"
                    >
                      Show More Majors ({filteredMajors.length - displayLimit}{" "}
                      remaining)
                    </Button>
                  </div>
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
                        majorOptions.find(
                          (m) =>
                            m.label.toLowerCase() === rec.major.toLowerCase()
                        )?.value || ""
                      ) ? (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">
                          Already Added
                        </span>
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
                  Click the button below to receive personalized major
                  suggestions.
                </p>
                <Button
                  onClick={getAIRecommendations}
                  className="bg-primary hover:bg- text-primary-foreground"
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
    </OnboardingCard>
  );
}
