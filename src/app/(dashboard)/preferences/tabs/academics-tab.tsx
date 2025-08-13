"use client";
import { Badge } from "@/components/ui/badge";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";
import {
  Search,
  X,
  Plus,
  Sparkles,
  GraduationCap,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useState, useEffect } from "react";
import React from "react";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
  isRigor?: boolean;
  onRigorChange?: (value: boolean) => void;
}

export default function AcademicsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  isRigor = false,
  onRigorChange,
}: AcademicsTabProps) {
  // State management for themes
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>("explore");
  const [isLoadingRecommendations, setIsLoadingRecommendations] =
    useState(false);
  const [recommendations, setRecommendations] = useState<ThemeRecommendation[]>(
    []
  );
  const [hasInitialLoad, setHasInitialLoad] = useState(false);
  const [hasSelChanges, setHasSelChanges] = useState(false);

  // Fetch user preferences
  const {
    data: userPreferences,
    isLoading: isFetchingPreferences,
    isError: preferencesError,
  } = useQuery({
    queryKey: ["userPreferences"],
    queryFn: async () => {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preferences`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch user preferences");
      }

      const rawData = await response.json();
      const parsedData =
        typeof rawData === "string" ? JSON.parse(rawData) : rawData;

      return parsedData?.academics?.major || [];
    },
  });

  // Fetch themes data
  const { data: themes = [], isLoading: isFetchingThemes } = useQuery({
    queryKey: ["themes"],
    queryFn: async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/themes/new`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch themes");
        }
        const themesData = await response.json();
        return themesData || [];
      } catch (error) {
        console.error("Failed to fetch themes:", error);
        return [];
      }
    },
  });

  // Initialize selected themes from user preferences
  useEffect(() => {
    if (userPreferences && themes.length > 0) {
      const preselectedThemes = themes
        .filter((theme: Theme) => userPreferences.includes(theme.theme))
        .map((theme: Theme) => theme.theme);

      setSelectedThemes(preselectedThemes);
      setHasInitialLoad(true);
    }
  }, [userPreferences, themes]);

  // Track changes after the initial load
  useEffect(() => {
    if (hasInitialLoad) {
      const hasThemeChanged =
        JSON.stringify(selectedThemes.sort()) !==
        JSON.stringify(userPreferences?.sort() ?? []);

      setHasSelChanges(hasThemeChanged);
    }
  }, [selectedThemes, userPreferences, hasInitialLoad]);

  // Update preferences mutation
  const updatePreferencesMutation = useMutation({
    mutationFn: async (updatedThemes: string[]) => {
      setSelectedThemes(updatedThemes);
      updatePreferences("academics", "major", updatedThemes);
      return updatedThemes;
    },
  });

  // Toggle theme selection
  const toggleTheme = (theme: Theme) => {
    const updatedThemes = selectedThemes.includes(theme.theme)
      ? selectedThemes.filter((t) => t !== theme.theme)
      : [...selectedThemes, theme.theme];

    updatePreferencesMutation.mutate(updatedThemes);
  };

  // Add recommended theme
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

  // Get AI recommendations
  const getAIRecommendations = async () => {
    setIsLoadingRecommendations(true);
    try {
      const response = await fetchWithAuth(`/api/major-suggestion`, {
        method: "POST",
      });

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
      toast.error("Failed to get recommendations. Please try again.");
      console.error(error);
    } finally {
      setIsLoadingRecommendations(false);
    }
  };

  // Group themes by category
  const groupedThemes = React.useMemo(() => {
    const filtered = searchTerm
      ? themes.filter((theme: Theme) => {
          const searchLower = searchTerm.toLowerCase();
          const matchesTheme = theme.theme.toLowerCase().includes(searchLower);
          const matchesDescription = theme.description
            ?.toLowerCase()
            .includes(searchLower);
          const matchesTitles = theme.common_titles?.some((title) =>
            title.toLowerCase().includes(searchLower)
          );
          const matchesCategory = theme.category
            ?.toLowerCase()
            .includes(searchLower);

          return (
            (matchesTheme ||
              matchesDescription ||
              matchesTitles ||
              matchesCategory) &&
            !selectedThemes.includes(theme.theme)
          );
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
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Academic Interests</h2>
        <Button
          className="rounded-full"
          onClick={onSave}
          disabled={!hasChanges || isSaving}
        >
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

      {/* Academic Rigor Preference Section */}
      <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-full">
              <GraduationCap className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-medium text-gray-900">
                Academic Rigor
              </h3>
              <p className="text-sm text-gray-600">
                Challenge yourself with advanced coursework
              </p>
            </div>
          </div>
          <Switch checked={isRigor} onCheckedChange={onRigorChange} />
        </div>

        {isRigor && (
          <div className="mt-4 p-3 bg-white rounded-md border border-blue-200">
            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-green-100 rounded-full mt-0.5">
                <Target className="h-4 w-4 text-green-600" />
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-900 flex items-center gap-2">
                  Great choice! Here's what this means for you:
                </h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li className="flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                    Universities will see your commitment to challenging
                    yourself
                  </li>
                  <li className="flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                    You'll be recommended for honors programs and advanced
                    courses
                  </li>
                  <li className="flex items-center gap-2">
                    <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
                    This preference helps match you with competitive academic
                    programs
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="w-full max-w-3xl">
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
                  className="bg-primary hover:bg-main/90 whitespace-nowrap rounded-md"
                  disabled={isLoadingRecommendations}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {isLoadingRecommendations
                    ? "Getting..."
                    : "Get Recommendations"}
                </Button>
              )}
            </div>

            {/* Selected Themes Section */}
            {selectedThemes.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Selected Themes</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedThemes.map((themeName, index) => {
                    const theme = themes.find(
                      (t: Theme) => t.theme === themeName
                    );
                    if (!theme) return null;

                    return (
                      <TooltipProvider key={`selected-${theme.theme}-${index}`}>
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
                                {theme.description}
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Loading State */}
            {isFetchingPreferences || isFetchingThemes ? (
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
                  <>
                    <h3 className="text-lg font-medium">Explore Themes</h3>
                    <div className="space-y-6">
                      {Object.entries(groupedThemes).map(
                        ([category, themes]) => (
                          <div key={category} className="space-y-3">
                            <h4 className="text-base font-medium text-gray-700 border-b border-gray-200 pb-2">
                              {category}
                            </h4>
                            <div className="flex flex-wrap gap-2">
                              {themes.map((theme: Theme, index: number) => (
                                <TooltipProvider
                                  key={`available-${theme.theme}-${index}`}
                                >
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="outline"
                                        onClick={() => toggleTheme(theme)}
                                        className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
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
                                          {theme.description}
                                        </p>
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              ))}
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  </>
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
    </div>
  );
}
