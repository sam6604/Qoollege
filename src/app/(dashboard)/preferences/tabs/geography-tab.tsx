"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ChevronsUpDown, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { MultiSelect } from "@/components/ui/multi-select";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import * as React from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";
import toast from "react-hot-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Constants for dropdown options
const STATES = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
  { value: "DC", label: "District of Columbia" },
  { value: "PR", label: "Puerto Rico" },
];

const CAMPUS_SETTING_OPTIONS = [
  { value: "Urban", label: "Urban" },
  { value: "Suburban", label: "Suburban" },
  { value: "Rural", label: "Rural" },
];

const SCHOOL_SIZE_OPTIONS = [
  { value: "Small", label: "Small (< 2,000 students)" },
  { value: "Medium", label: "Medium (2,000 - 15,000 students)" },
  { value: "Large", label: "Large (> 15,000 students)" },
];

const SCHOOL_TYPE_OPTIONS = [
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
];

const CAMPUS_SIZE_OPTIONS = [
  { value: "S", label: "Small (< 5,000 students)" },
  { value: "M", label: "Medium (5,000 - 15,000 students)" },
  { value: "L", label: "Large (> 15,000 students)" },
];

interface GeographyTabProps {
  preferences: PreferencesState["geography"];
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

const stateMap = new Map(STATES.map((s) => [s.value, s.label]));
const STATE_DISPLAY_LIMIT = 2;
const STATE_SELECTION_LIMIT = 5;

export default function GeographyTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  isReadOnly = false,
}: GeographyTabProps) {
  const [stateValidationError, setStateValidationError] = React.useState<
    string | null
  >(null);
  // Fetch local amenities using React Query
  // const { data: localAmenitiesOptions = [], isLoading: isFetchingAmenities } =
  //   useQuery({
  //     queryKey: ["localAmenities"],
  //     queryFn: async () => {
  //       const response = await fetch(
  //         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/localAmenities`
  //       );

  //       if (!response.ok) {
  //         throw new Error("Failed to fetch local amenities");
  //       }

  //       const amenities: string[] = await response.json();

  //       return amenities
  //         .map((amenity) => ({
  //           value: amenity.toLowerCase().replace(/\s+/g, "-"),
  //           label: amenity,
  //         }))
  //         .sort((a, b) => a.label.localeCompare(b.label));
  //     },
  //     // enabled: false,
  //   });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Personal Preferences</h2>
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

      <Alert className="bg-card ">
        <Info className="h-4 w-4" />
        {/* <AlertTitle>Optional Preferences</AlertTitle> */}
        <AlertDescription>
          These preferences are optional. If you choose not to select any, they
          won’t be factored into your recommendations.
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="state" className="text-sm font-medium">
            Preferred States
          </Label>
          {stateValidationError && (
            <p className="text-sm font-medium text-destructive">
              {stateValidationError}
            </p>
          )}
          <MultiSelect
            options={STATES}
            defaultValue={preferences.state || []}
            onValueChange={(value) => {
              updatePreferences("geography", "state", value);
            }}
            placeholder="Select states..."
            maxCount={STATE_DISPLAY_LIMIT}
            maxSelections={STATE_SELECTION_LIMIT}
            onValidationError={setStateValidationError}
            className="min-h-10 h-auto rounded-md"
            variant={"secondary"}
            animationConfig={{
              badgeAnimation: "fade",
              popoverAnimation: "scale",
            }}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="campusSetting" className="text-sm font-medium">
            Campus Setting Preference
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full justify-between text-sm h-10 rounded-md dark:bg-background/40 bg-background border-0"
              >
                {preferences.campusSetting || "Select campus setting..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 bg-background" align="start">
              <Command className="w-full bg-background ">
                <CommandInput placeholder="Search campus setting..." />
                <CommandList>
                  <CommandEmpty>No option found.</CommandEmpty>
                  <CommandGroup>
                    {preferences.campusSetting && (
                      <CommandItem
                        key="clear"
                        value="clear"
                        className="text-sm text-red-600"
                        onSelect={() => {
                          updatePreferences("geography", "campusSetting", "");
                        }}
                      >
                        Clear selection
                      </CommandItem>
                    )}
                    {CAMPUS_SETTING_OPTIONS.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        className="text-sm"
                        onSelect={() => {
                          updatePreferences(
                            "geography",
                            "campusSetting",
                            option.value
                          );
                        }}
                      >
                        <CheckIcon
                          className={cn(
                            "mr-2 h-4 w-4",
                            preferences.campusSetting === option.value
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="schoolSize" className="text-sm font-medium">
            School Size Preference
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full justify-between text-sm h-10 rounded-md dark:bg-background/40 bg-background border-0"
              >
                {preferences.schoolSize
                  ? SCHOOL_SIZE_OPTIONS.find(
                      (size) => size.value === preferences.schoolSize
                    )?.label
                  : "Select school size..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 bg-background" align="start">
              <Command className="w-full bg-background ">
                <CommandInput placeholder="Search school size..." />
                <CommandList>
                  <CommandEmpty>No option found.</CommandEmpty>
                  <CommandGroup>
                    {preferences.schoolSize && (
                      <CommandItem
                        key="clear"
                        value="clear"
                        className="text-sm text-red-600"
                        onSelect={() => {
                          updatePreferences("geography", "schoolSize", "");
                        }}
                      >
                        Clear selection
                      </CommandItem>
                    )}
                    {SCHOOL_SIZE_OPTIONS.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        className="text-sm"
                        onSelect={() => {
                          updatePreferences(
                            "geography",
                            "schoolSize",
                            option.value
                          );
                        }}
                      >
                        <CheckIcon
                          className={cn(
                            "mr-2 h-4 w-4",
                            preferences.schoolSize === option.value
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <div className="space-y-2">
          <Label htmlFor="schoolType" className="text-sm font-medium">
            School Type Preference
          </Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full justify-between text-sm h-10 rounded-md dark:bg-background/40 bg-background border-0"
              >
                {preferences.schoolType
                  ? SCHOOL_TYPE_OPTIONS.find(
                      (type) => type.value === preferences.schoolType
                    )?.label
                  : "Select school type..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 bg-background" align="start">
              <Command className="w-full bg-background  ">
                <CommandInput placeholder="Search school type..." />
                <CommandList>
                  <CommandEmpty>No option found.</CommandEmpty>
                  <CommandGroup>
                    {preferences.schoolType && (
                      <CommandItem
                        key="clear"
                        value="clear"
                        className="text-sm text-red-600"
                        onSelect={() => {
                          updatePreferences("geography", "schoolType", "");
                        }}
                      >
                        Clear selection
                      </CommandItem>
                    )}
                    {SCHOOL_TYPE_OPTIONS.map((option) => (
                      <CommandItem
                        key={option.value}
                        value={option.value}
                        className="text-sm"
                        onSelect={() => {
                          updatePreferences(
                            "geography",
                            "schoolType",
                            option.value
                          );
                        }}
                      >
                        <CheckIcon
                          className={cn(
                            "mr-2 h-4 w-4",
                            preferences.schoolType === option.value
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* <div className="space-y-2">
        <Label className="text-sm font-medium">Local Amenities</Label>
        {isFetchingAmenities ? (
          <div className="flex items-center justify-center py-4">
            <Loader />
            <span className="ml-2 text-sm text-muted-foreground">
              Loading amenities...
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {localAmenitiesOptions.map((amenity) => (
              <Badge
                key={amenity.value}
                variant={
                  preferences.localAmenities.includes(amenity.value)
                    ? "default"
                    : "outline-solid"
                }
                className={`cursor-pointer text-sm py-1.5 px-3 ${
                  preferences.localAmenities.includes(amenity.value)
                    ? ""
                    : "hover:bg-primary/10"
                }`}
                onClick={() => {
                  const current = preferences.localAmenities;
                  updatePreferences(
                    "geography",
                    "localAmenities",
                    current.includes(amenity.value)
                      ? current.filter((a) => a !== amenity.value)
                      : [...current, amenity.value]
                  );
                }}
              >
                {amenity.label}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="campusSize" className="text-sm font-medium">
          Campus Size
        </Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              className="w-full justify-between text-sm h-10"
            >
              {preferences.campusSize
                ? CAMPUS_SIZE_OPTIONS.find(
                    (size) => size.value === preferences.campusSize
                  )?.label
                : "Select campus size..."}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-0 bg-background" align="start">
              <Command className="w-full bg-background ">
              <CommandInput placeholder="Search campus size..." />
              <CommandList>
                <CommandEmpty>No option found.</CommandEmpty>
                <CommandGroup>
                  {CAMPUS_SIZE_OPTIONS.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      className="text-sm"
                      onSelect={() => {
                        updatePreferences(
                          "geography",
                          "campusSize",
                          option.value
                        );
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          preferences.campusSize === option.value
                            ? "opacity-100"
                            : "opacity-0"
                        )}
                      />
                      {option.label}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div> */}
    </div>
  );
}
