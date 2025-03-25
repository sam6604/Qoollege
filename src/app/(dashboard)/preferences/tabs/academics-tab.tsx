"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";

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
  // Fetch majors using React Query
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
      const sortedMajors = majors.sort((a, b) => a.localeCompare(b));

      // Map the sorted majors to the desired format
      return sortedMajors.map((major) => ({
        value: major.toLowerCase().replace(/\s+/g, "-"),
        label: major,
      }));
    },
  });

  // Function to set major preference to null
  const clearMajorPreference = () => {
    updatePreferences("academics", "major", null);
  };

  // Function to initialize major array if it's null
  const initializeMajorArray = () => {
    if (preferences.major === null) {
      updatePreferences("academics", "major", []);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Academic Interests</h2>
        <Button onClick={onSave} disabled={!hasChanges || isSaving}>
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

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label className="text-sm font-medium">Preferred Majors</Label>
          {preferences.major !== null && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearMajorPreference}
              className="text-xs"
            >
              No preferred major
            </Button>
          )}
        </div>

        {isFetchingMajors ? (
          <div className="flex items-center justify-center py-4">
            <Loader />
            <span className="ml-2 text-sm text-muted-foreground">
              Loading majors...
            </span>
          </div>
        ) : (
          <>
            {preferences.major === null ? (
              <div className="space-y-4">
                <Alert variant="default" className="bg-blue-50 border-blue-200">
                  <AlertCircle className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-600">
                    No specific major preference. All majors will be considered.
                  </AlertDescription>
                </Alert>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={initializeMajorArray}
                >
                  Select specific majors instead
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {majorOptions.map((major) => (
                  <Badge
                    key={major.value}
                    variant={
                      preferences.major?.includes(major.value)
                        ? "default"
                        : "outline"
                    }
                    className={`cursor-pointer text-sm py-1.5 px-3 ${
                      preferences.major?.includes(major.value)
                        ? ""
                        : "hover:bg-primary/10"
                    }`}
                    onClick={() => {
                      const current = preferences.major || [];
                      updatePreferences(
                        "academics",
                        "major",
                        current.includes(major.value)
                          ? current.filter((m) => m !== major.value)
                          : [...current, major.value]
                      );
                    }}
                  >
                    {major.label}
                  </Badge>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
