"use client";

import { Search, X, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import React from "react";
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
  category: string;
  theme: string;
  common_titles: string[];
  description: string;
  cip_codes: string[];
}

interface ThemeRecommendation {
  theme: string;
  reasoning: string;
}

interface MajorProps {
  preferences?: PreferencesState["academics"];
  onComplete: () => void;
  onBack: () => void;
  currentStep?: string;
}

export default function Major({
  preferences,
  onComplete,
  onBack,
  currentStep,
}: MajorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("explore");
  const [isLoadingRecommendations, setIsLoadingRecommendations] =
    useState(false);
  const [recommendations, setRecommendations] = useState<ThemeRecommendation[]>(
    []
  );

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
          `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/users/preferences`
        );
      } catch (fetchError) {
        console.error("Network error fetching user preferences:", fetchError);
        toast.error(
          "Unable to connect to the server. Please check your internet connection and try again."
        );
        throw fetchError;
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
            userMessage =
              "You don't have permission to access your preferences.";
            break;
          case 404:
            console.log("No user preferences found - returning empty array");
            return [];
          case 429:
            userMessage =
              "Too many requests. Please wait a moment and try again.";
            break;
          case 500:
            userMessage =
              "Server error while loading your preferences. Please try again.";
            break;
          case 502:
          case 503:
          case 504:
            userMessage =
              "Service temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            userMessage = "Failed to load your preferences. Please try again.";
        }

        toast.error(userMessage);
        throw new Error(userMessage);
      }

      const rawData = await response.json();
      const parsedData =
        typeof rawData === "string" ? JSON.parse(rawData) : rawData;

      return parsedData?.academics?.major || [];
    },
    retry: (failureCount, error) => {
      if (
        error.message.includes("session has expired") ||
        error.message.includes("permission")
      ) {
        return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  const {
    data: themes = [],
    isLoading: isFetchingThemes,
    isError: themesError,
    error: themesErrorDetails,
  } = useQuery({
    queryKey: ["themes"],
    queryFn: async () => {
      let response;

      try {
        response = await fetch(
          `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/themes/new`
        );
      } catch (fetchError) {
        console.error("Network error fetching themes:", fetchError);
        toast.error(
          "Unable to connect to the server. Please check your internet connection and try again."
        );
        throw fetchError;
      }

      if (!response.ok) {
        const status = response.status;
        console.error(`HTTP error fetching themes: ${status}`);

        let userMessage;
        switch (status) {
          case 401:
            userMessage = "Your session has expired. Please sign in again.";
            break;
          case 403:
            userMessage = "You don't have permission to access themes.";
            break;
          case 404:
            userMessage = "Themes not found. Please contact support.";
            break;
          case 429:
            userMessage =
              "Too many requests. Please wait a moment and try again.";
            break;
          case 500:
            userMessage =
              "Server error while loading themes. Please try again.";
            break;
          case 502:
          case 503:
          case 504:
            userMessage =
              "Service temporarily unavailable. Please try again in a few minutes.";
            break;
          default:
            userMessage = "Failed to load themes. Please try again.";
        }

        toast.error(userMessage);
        throw new Error(userMessage);
      }

      const themesData = await response.json();

      if (!Array.isArray(themesData)) {
        console.error("Invalid themes data format:", themesData);
        toast.error("Received invalid themes data. Please refresh the page.");
        throw new Error("Invalid data format");
      }

      return themesData;
    },
    retry: (failureCount, error) => {
      if (
        error.message.includes("session has expired") ||
        error.message.includes("permission")
      ) {
        return false;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  if (preferencesError) {
    console.log("Preferences failed to load:", preferencesErrorDetails);
  }

  if (themesError) {
    console.log("Themes failed to load:", themesErrorDetails);
  }

  useEffect(() => {
    if (userPreferences && themes.length > 0) {
      const preselectedThemes = themes
        .filter((theme: Theme) => userPreferences.includes(theme.theme))
        .map((theme: Theme) => theme.theme);

      setSelectedThemes(preselectedThemes);
    }
  }, [userPreferences, themes]);

  const updatePreferencesMutation = useMutation({
    mutationFn: async (updatedThemes: string[]) => {
      const updatedPreferences = {
        academics: { major: updatedThemes },
      };

      const { data: response, error } = await tryCatch(
        fetchWithAuth(
          `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/users/preference`,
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
      if (!response.ok) {
        throw new Error("Failed to update preferences");
      }
    },
    onSuccess: (_, updatedThemes) => {
      toast.success("Theme preferences updated!");
      setSelectedThemes(updatedThemes);
    },
    onError: () => {
      toast.error(
        "Failed to update preferences. Please contact support & try again."
      );
    },
  });

  const toggleTheme = (theme: Theme) => {
    const updatedThemes = selectedThemes.includes(theme.theme)
      ? selectedThemes.filter((t) => t !== theme.theme)
      : [...selectedThemes, theme.theme];

    updatePreferencesMutation.mutate(updatedThemes);
  };

  const addRecommendedTheme = (themeName: string) => {
    const theme = themes.find(
      (t: Theme) => t.theme.toLowerCase() === themeName.toLowerCase()
    );

    if (theme && !selectedThemes.includes(theme.theme)) {
      const updatedThemes = [...selectedThemes, theme.theme];
      updatePreferencesMutation.mutate(updatedThemes);
      toast.success(`Added ${theme.theme} to your selected themes`);
    } else if (!theme) {
      toast.error(`Could not find ${themeName} in available themes`);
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
        throw new Error("Failed to get theme recommendations");
      }

      const data = await response.json();

      // Map major recommendations to theme recommendations
      const themeRecommendations =
        data.recommendations?.map((rec: any) => ({
          theme: rec.major, // Assuming the API returns major names that correspond to theme names
          reasoning: rec.reasoning,
        })) || [];

      setRecommendations(themeRecommendations);
      setActiveTab("recommended");
      toast.success("AI has suggested themes based on your profile!");
    } catch (error) {
      toast.error(
        "Failed to get recommendations. Please contact support & try again."
      );
      console.error(error);
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  // Group themes by category
  const groupedThemes = React.useMemo(() => {
    const filtered = searchTerm
      ? themes.filter((theme: Theme) => {
          if (selectedThemes.includes(theme.theme)) return false;

          const searchTerms = searchTerm.toLowerCase().trim().split(/\s+/);
          const themeName = theme.theme.toLowerCase();
          const themeDescription = theme.description?.toLowerCase() || "";
          const commonTitles =
            theme.common_titles?.join(" ").toLowerCase() || "";
          const category = theme.category?.toLowerCase() || "";

          // Combine all searchable text including category
          const searchableText = `${themeName} ${themeDescription} ${commonTitles} ${category}`;

          // Check if all search terms are present in the combined searchable text
          return searchTerms.every((term) => searchableText.includes(term));
        })
      : themes.filter((theme: Theme) => !selectedThemes.includes(theme.theme));

    // Group by category
    const grouped = filtered.reduce(
      (acc: Record<string, Theme[]>, theme: Theme) => {
        if (!acc[theme.category]) {
          acc[theme.category] = [];
        }
        acc[theme.category].push(theme);
        return acc;
      },
      {}
    );

    // Sort categories alphabetically and sort themes within each category
    const sortedCategories = Object.keys(grouped).sort();
    const result: Record<string, Theme[]> = {};
    sortedCategories.forEach((category) => {
      result[category] = grouped[category].sort((a: Theme, b: Theme) =>
        a.theme.localeCompare(b.theme)
      );
    });

    return result;
  }, [themes, selectedThemes, searchTerm]);

  return (
    <OnboardingCard
      heading="Academic Interests"
      subHeading="Tell us about your preferred academic themes"
      onNext={onComplete}
      onBack={onBack}
      isLoading={
        isFetchingThemes ||
        isFetchingPreferences ||
        updatePreferencesMutation.isPending
      }
      disabled={selectedThemes.length === 0}
      currentStep={currentStep}
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Selected Themes Section */}
        {selectedThemes.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Themes</h3>
            <div className="flex flex-wrap gap-2">
              {selectedThemes.map((themeName, i) => {
                const theme = themes.find((t: Theme) => t.theme === themeName);
                return (
                  theme && (
                    <TooltipProvider key={i}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            onClick={() => toggleTheme(theme)}
                            className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-primary text-primary-foreground hover:text-primary-foreground hover:bg-main/90 border-transparent"
                            disabled={updatePreferencesMutation.isPending}
                          >
                            {theme.theme} <X className="ml-2 h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent className="w-80 p-4 bg-white shadow-lg rounded-lg border">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-base">
                                {theme.theme}
                              </h4>
                              <Badge variant="outline" className="text-xs">
                                {theme.category}
                              </Badge>
                            </div>
                            {theme.common_titles &&
                              theme.common_titles.length > 0 && (
                                <div>
                                  <p className="text-sm font-medium text-gray-600">
                                    Common titles:
                                  </p>
                                  <p className="text-sm">
                                    {theme.common_titles.join(", ")}
                                  </p>
                                </div>
                              )}
                            <p className="text-sm text-gray-600">
                              {theme.description || ""}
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
            <TabsTrigger value="explore">Explore Themes</TabsTrigger>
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
            {/* Search and Button Row */}
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  type="text"
                  placeholder="Search themes by name, category, or description"
                  className="pl-9 w-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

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
            {isFetchingThemes || isFetchingPreferences ? (
              <div className="flex items-center justify-center py-4">
                <Loader />
                <span className="ml-2 text-sm text-muted-foreground">
                  Loading themes...
                </span>
              </div>
            ) : (
              <>
                {/* Available Themes */}
                {Object.keys(groupedThemes).length > 0 ? (
                  <div className="space-y-6">
                    {Object.entries(groupedThemes).map(([category, themes]) => (
                      <div key={category} className="space-y-3">
                        <h4 className="text-base font-medium text-gray-700 border-b border-gray-200 pb-2">
                          {category}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {themes.map((theme: Theme, index: number) => (
                            <TooltipProvider key={`${theme.theme}-${index}`}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="outline"
                                    className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                                    onClick={() => toggleTheme(theme)}
                                    disabled={
                                      updatePreferencesMutation.isPending
                                    }
                                  >
                                    {theme.theme}{" "}
                                    <Plus className="ml-2 h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent className="w-80 p-4 bg-white shadow-lg rounded-lg border">
                                  <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                      <h4 className="font-semibold text-base">
                                        {theme.theme}
                                      </h4>
                                      <Badge
                                        variant="outline"
                                        className="text-xs"
                                      >
                                        {theme.category}
                                      </Badge>
                                    </div>
                                    {theme.common_titles &&
                                      theme.common_titles.length > 0 && (
                                        <div>
                                          <p className="text-sm font-medium text-gray-600">
                                            Common titles:
                                          </p>
                                          <p className="text-sm">
                                            {theme.common_titles.join(", ")}
                                          </p>
                                        </div>
                                      )}
                                    <p className="text-sm text-gray-600">
                                      {theme.description || ""}
                                    </p>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : !searchTerm ? (
                  <p className="text-gray-500 text-sm text-center py-4">
                    All available themes have been selected.
                  </p>
                ) : (
                  <p className="text-gray-500 text-sm text-center py-4">
                    No educational themes found with this search. Try searching
                    for something else? 🤔
                  </p>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="recommended" className="space-y-4 pt-4">
            {isLoadingRecommendations ? (
              <div className="flex flex-col items-center justify-center py-8">
                <Loader className="h-8 w-8" />
                <span className="mt-4 text-sm text-muted-foreground">
                  Analyzing your profile to find the perfect themes...
                </span>
              </div>
            ) : recommendations.length > 0 ? (
              <div className="space-y-4">
                {recommendations.map((rec, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center">
                        <Sparkles className="h-4 w-4 text-primary mr-2" />
                        <h3 className="font-medium text-base">{rec.theme}</h3>
                      </div>
                      {selectedThemes.includes(rec.theme) ? (
                        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded-full">
                          Already Added
                        </span>
                      ) : (
                        <Button
                          onClick={() => addRecommendedTheme(rec.theme)}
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
                  Click the button below to receive personalized theme
                  suggestions.
                </p>
                <Button
                  onClick={getAIRecommendations}
                  className="bg-primary hover:bg-main/90 text-primary-foreground"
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
