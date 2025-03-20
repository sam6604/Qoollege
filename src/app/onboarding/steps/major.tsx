"use client";

import { Search, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
import OnboardingCard from "@/components/onboarding/card";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import Loader from "@/components/ui/loader";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { PreferencesState } from "@/types/preferences";

interface Major {
  value: string;
  label: string;
}

interface MajorProps {
  preferences?: PreferencesState["academics"];
  onComplete: () => void;
  onBack: () => void;
}

export default function Major({ preferences, onComplete, onBack }: MajorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedMajors, setSelectedMajors] = useState<string[]>([]);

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
  
  const { data: majorOptions = [], isLoading: isFetchingMajors } = useQuery({
    queryKey: ["majors"],
    queryFn: async () => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities/major-offerings`
      );

      if (!response.ok) {
        throw new Error("Failed to fetch major options");
      }

      const majors: string[] = await response.json();
      return majors.map((major) => ({
        value: major.toLowerCase().replace(/\s+/g, "-"),
        label: major,
      }));
    },
  });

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

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/preference`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatedPreferences),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update preferences");
      }
    },
    onSuccess: (_, updatedMajors) => {
      toast.success("Major preferences updated!");
      setSelectedMajors(updatedMajors);
    },
    onError: () => {
      toast.error("Failed to update preferences. Please try again.");
    },
  });

  const toggleMajor = (major: Major) => {
    const updatedMajors = selectedMajors.includes(major.value)
      ? selectedMajors.filter((m) => m !== major.value) 
      : [...selectedMajors, major.value]; 

    updatePreferencesMutation.mutate(updatedMajors);
  };

  const filteredMajors = searchTerm
    ? majorOptions.filter(
        (major) =>
          major.label.toLowerCase().includes(searchTerm.toLowerCase()) &&
          !selectedMajors.includes(major.value)
      )
    : majorOptions.filter((major) => !selectedMajors.includes(major.value));

  return (
    <OnboardingCard
      heading="Majors"
      subHeading="Tell us about your preferred majors"
      onNext={onComplete}
      onBack={onBack}
      isLoading={
        isFetchingMajors || isFetchingPreferences || updatePreferencesMutation.isPending
      }
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <Input
              type="text"
              placeholder="Search"
              className="pl-9 w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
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
            {/* Selected Majors */}
            {selectedMajors.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Selected Majors</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedMajors.map((majorValue) => {
                    const major = majorOptions.find(
                      (m) => m.value === majorValue
                    );
                    return (
                      major && (
                        <Button
                          key={major.value}
                          variant="outline"
                          onClick={() => toggleMajor(major)}
                          className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white hover:text-white border-transparent hover:bg-[#2851db]"
                          disabled={updatePreferencesMutation.isPending}
                        >
                          {major.label} <X className="ml-2 h-4 w-4" />
                        </Button>
                      )
                    );
                  })}
                </div>
              </div>
            )}

            {/* Available Majors */}
            {filteredMajors.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Explore Majors</h3>
                <div className="flex flex-wrap gap-2">
                  {filteredMajors.map((major) => (
                    <Button
                      key={major.value}
                      variant="outline"
                      onClick={() => toggleMajor(major)}
                      className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-white text-black hover:bg-gray-50"
                      disabled={updatePreferencesMutation.isPending}
                    >
                      {major.label} <Plus className="ml-2 h-4 w-4" />
                    </Button>
                  ))}
                </div>
              </div>
            ) : !searchTerm ? (
              null
            ):(
              <p className="text-gray-500 text-sm">
                No majors found with this keyword.
              </p>
            )}
          </>
        )}
      </div>
    </OnboardingCard>
  );
}
