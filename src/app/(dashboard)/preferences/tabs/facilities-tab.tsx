"use client";

import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";
import toast from "react-hot-toast";

interface FacilitiesTabProps {
  preferences: PreferencesState["campusFacilities"];
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
  isReadOnly?: boolean;
}

export default function FacilitiesTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  isReadOnly = false,
}: FacilitiesTabProps) {
  // Fetch lab facilities using React Query
  const {
    data: labFacilitiesOptions = [],
    isLoading: isFetchingLabFacilities,
  } = useQuery({
    queryKey: ["labFacilities"],
    queryFn: async () => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/LabfacilitiesType`
      );

      if (!response.ok) {
        toast.error("Failed to fetch lab facilities");
      }

      const facilities: string[] = await response.json();

      return facilities.map((facility) => ({
        value: facility.toLowerCase().replace(/\s+/g, "-"),
        label: facility,
      }));
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Campus Facilities</h2>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center space-x-3">
            <Checkbox
              id="dormFacilities"
              className="h-5 w-5"
              checked={preferences.dormFacilities}
              onCheckedChange={(checked) => {
                updatePreferences(
                  "campusFacilities",
                  "dormFacilities",
                  !!checked
                );
              }}
            />
            <Label htmlFor="dormFacilities" className="text-sm font-medium">
              Dorm Facilities
            </Label>
          </div>

          <div className="flex items-center space-x-3">
            <Checkbox
              id="cafeteria"
              className="h-5 w-5"
              checked={preferences.cafeteria}
              onCheckedChange={(checked) => {
                updatePreferences("campusFacilities", "cafeteria", !!checked);
              }}
            />
            <Label htmlFor="cafeteria" className="text-sm font-medium">
              Cafeteria
            </Label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center space-x-3">
            <Checkbox
              id="library"
              className="h-5 w-5"
              checked={preferences.library}
              onCheckedChange={(checked) => {
                updatePreferences("campusFacilities", "library", !!checked);
              }}
            />
            <Label htmlFor="library" className="text-sm font-medium">
              Library
            </Label>
          </div>

          <div className="flex items-center space-x-3">
            <Checkbox
              id="commuteServices"
              className="h-5 w-5"
              checked={preferences.commuteServices}
              onCheckedChange={(checked) => {
                updatePreferences(
                  "campusFacilities",
                  "commuteServices",
                  !!checked
                );
              }}
            />
            <Label htmlFor="commuteServices" className="text-sm font-medium">
              Commute Services
            </Label>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium">Lab Facilities</Label>
        {isFetchingLabFacilities ? (
          <div className="flex items-center justify-center py-4">
            <Loader />
            <span className="ml-2 text-sm text-muted-foreground">
              Loading lab facilities...
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {labFacilitiesOptions.map((lab) => (
              <Badge
                key={lab.value}
                variant={
                  preferences.labfacilities.includes(lab.value)
                    ? "default"
                    : "outline"
                }
                className={`cursor-pointer text-sm py-1.5 px-3 ${
                  preferences.labfacilities.includes(lab.value)
                    ? ""
                    : "hover:bg-primary/10"
                }`}
                onClick={() => {
                  const current = preferences.labfacilities;
                  updatePreferences(
                    "campusFacilities",
                    "labfacilities",
                    current.includes(lab.value)
                      ? current.filter((l) => l !== lab.value)
                      : [...current, lab.value]
                  );
                }}
              >
                {lab.label}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
