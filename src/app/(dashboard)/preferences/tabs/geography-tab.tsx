"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckIcon, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import * as React from "react"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  usePopoverClose
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import Loader from "@/components/ui/loader";
import type { PreferencesState } from "@/types/preferences";
import toast from 'react-hot-toast';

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
  { value: "CL", label: "California" },
];

const URBAN_RURAL_OPTIONS = [
  { value: "Urban", label: "Urban" },
  { value: "Suburban", label: "Suburban" },
  { value: "Rural", label: "Rural" },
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
}

const stateMap = new Map(STATES.map((s) => [s.value, s.label]));

export default function GeographyTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
}: GeographyTabProps) {
  // Fetch local amenities using React Query
  // const { data: localAmenitiesOptions = [], isLoading: isFetchingAmenities } =
  //   useQuery({
  //     queryKey: ["localAmenities"],
  //     queryFn: async () => {
  //       const response = await fetch(
  //         `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/localAmenities`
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

  const [open, setOpen] = React.useState(false)
  const [commandValue, setCommandValue] = React.useState("");

  function StateCommandItem({
    state,
    selectedState,
  }: {
    state: { value: string; label: string }
    selectedState: string[]
  }) {
    // Get the close function from our hook
    const closePopover = usePopoverClose()

    return (
      <CommandItem
        value={`${state.label} ${state.value}`}
        className="text-sm"
        onMouseDown={(e) => {
          e.preventDefault();

          const current = preferences.state || [];
          const newStates = current.includes(state.value)
            ? current.filter((s) => s !== state.value)
            : [...current, state.value];
          updatePreferences("geography", "state", newStates)
          // Close the popover after selection
          // closePopover()
        }}
      >
        {state.label}
        {preferences.state.includes(state.value) && (
          <CheckIcon className="ml-auto h-4 w-4" />
        )}
      </CommandItem>
    )
  }


  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Personal Preferences</h2>
        <Button className="rounded-full" onClick={onSave} disabled={!hasChanges || isSaving}>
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
          <Label htmlFor="state" className="text-sm font-medium">
            Preferred State
          </Label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" className="w-full justify-between items-center text-sm h-10 rounded-md">
                <span className="truncate">
                  {Array.isArray(preferences.state) && preferences.state.length > 0
                    ? preferences.state
                      .map((code) => stateMap.get(code))
                      .filter(Boolean)
                      .join(", ")
                    : "Select states..."}
                </span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0" align="start">
              <Command className="w-full">
                <CommandInput placeholder="Search state..." />
                <CommandList>
                  <CommandEmpty>No state found.</CommandEmpty>
                  <CommandGroup className="max-h-60 overflow-y-auto">
                    {STATES.map((state) => (
                      <StateCommandItem
                        key={state.value}
                        state={state}
                        selectedState={preferences.state}
                      />
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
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
                className="w-full justify-between text-sm h-10"
              >
                {preferences.campusSetting || "Select campus setting..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0" align="start">
              <Command className="w-full">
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
                          updatePreferences(
                            "geography",
                            "campusSetting",
                            ""
                          );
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
                className="w-full justify-between text-sm h-10"
              >
                {preferences.schoolSize
                  ? SCHOOL_SIZE_OPTIONS.find(
                      (size) => size.value === preferences.schoolSize
                    )?.label
                  : "Select school size..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0" align="start">
              <Command className="w-full">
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
                          updatePreferences(
                            "geography",
                            "schoolSize",
                            ""
                          );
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
                className="w-full justify-between text-sm h-10"
              >
                {preferences.schoolType
                  ? SCHOOL_TYPE_OPTIONS.find(
                      (type) => type.value === preferences.schoolType
                    )?.label
                  : "Select school type..."}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0" align="start">
              <Command className="w-full">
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
                          updatePreferences(
                            "geography",
                            "schoolType",
                            ""
                          );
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
          <PopoverContent className="p-0" align="start">
              <Command className="w-full">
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