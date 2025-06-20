"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import Loader from "@/components/ui/loader";
import { fetchWithAuth } from "@/lib/api";
import { toast } from "react-hot-toast";
import { Checkbox } from "@/components/ui/checkbox";

// Updated to use numbers instead of strings
const DIVISION_OPTIONS = [
  { value: 1, label: "Division I" },
  { value: 2, label: "Division II" },
  { value: 3, label: "Division III" },
  { value: 4, label: "NAIA" },
];

// Updated collegiate sport interface with div as number array
interface CollegiateSport {
  gender: string;
  div: number[]; // Changed from number | null to number[]
  sport: string;
}

// Updated preferences state interface
interface AthleticsPreferences {
  collegiate: CollegiateSport[];
}

interface PreferencesState {
  athletics: AthleticsPreferences;
  // other preference sections...
}

interface AthleticsTabProps {
  preferences: PreferencesState["athletics"];
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

export default function AthleticsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
}: AthleticsTabProps) {
  // Initialize with empty array if collegiate doesn't exist yet
  useEffect(() => {
    if (!preferences.collegiate) {
      updatePreferences("athletics", "collegiate", []);
    }
  }, [preferences, updatePreferences]);

  const [newCollegiateSport, setNewCollegiateSport] = useState<CollegiateSport>(
    {
      gender: "Male", // Default to Male
      div: [], // Initialize as empty array
      sport: "",
    }
  );

  // State to control the division popover
  const [divisionPopoverOpen, setDivisionPopoverOpen] = useState(false);

  // Fetch sports options using React Query
  const { data: sportsOptions = [], isLoading: isFetchingSports } = useQuery({
    queryKey: ["sports", "gender"],
    queryFn: async () => {
      // First API call: Get user profile to extract gender
      const userResponse = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`
      );

      if (!userResponse.ok) {
        toast.error("Failed to fetch user profile");
      }

      const userData = await userResponse.json();
      const gender = userData.gender || "male"; // Default to male if gender is null

      // Set the gender in the new collegiate sport
      setNewCollegiateSport((prev) => ({
        ...prev,
        gender: gender.charAt(0).toUpperCase() + gender.slice(1), // Capitalize first letter
      }));

      // Second API call: Get sports based on gender
      const sportsResponse = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/AllAthletics?gender=${gender}`
      );

      if (!sportsResponse.ok) {
        toast.error("Failed to fetch sports options");
      }

      const sports: string[] = await sportsResponse.json();

      const sortedSports = sports.sort((a, b) => a.localeCompare(b));

      // Map the sorted sports to the desired format
      return sortedSports.map((sport) => ({
        value: sport.toLowerCase(),
        label: sport.charAt(0).toUpperCase() + sport.slice(1), // Capitalize first letter
      }));
    },
  });

  // Toggle a division in the selected divisions array
  const toggleDivision = (divValue: number) => {
    setNewCollegiateSport((prev) => {
      // Check if the division is already selected
      const isSelected = prev.div.includes(divValue);

      if (isSelected) {
        // Remove the division if it's already selected
        return {
          ...prev,
          div: prev.div.filter((d) => d !== divValue),
        };
      } else {
        // Add the division if it's not already selected
        return {
          ...prev,
          div: [...prev.div, divValue],
        };
      }
    });
  };

  // Replace the addCollegiateSport function with this updated version that handles division arrays
  const addCollegiateSport = () => {
    if (newCollegiateSport.div.length > 0 && newCollegiateSport.sport) {
      // Get the sport label (capitalized version)
      const sportLabel =
        sportsOptions.find((s) => s.value === newCollegiateSport.sport)
          ?.label ||
        newCollegiateSport.sport.charAt(0).toUpperCase() +
          newCollegiateSport.sport.slice(1);

      // Create the new sport with capitalized sport name
      const newSport = {
        ...newCollegiateSport,
        sport: sportLabel,
      };

      // Check if we've reached the maximum limit of 5 entries
      if ((preferences.collegiate || []).length >= 5) {
        toast.error("You can only add up to 5 collegiate sports.");
        return;
      }

      // Check for duplicates - a sport is a duplicate if it has the same name
      const isDuplicate = (preferences.collegiate || []).some(
        (sport) => sport.sport.toLowerCase() === sportLabel.toLowerCase()
      );

      if (isDuplicate) {
        toast.error(
          "This sport already exists. You can select multiple divisions for a sport."
        );
        return;
      }

      updatePreferences("athletics", "collegiate", [
        ...(preferences.collegiate || []),
        newSport,
      ]);
      setNewCollegiateSport({
        gender: newCollegiateSport.gender, // Keep the same gender
        div: [], // Reset to empty array
        sport: "",
      });

      // Close the division popover
      setDivisionPopoverOpen(false);
    } else if (newCollegiateSport.div.length === 0) {
      toast.error("Please select at least one division.");
    }
  };

  const removeCollegiateSport = (index: number) => {
    updatePreferences(
      "athletics",
      "collegiate",
      (preferences.collegiate || []).filter((_, i) => i !== index)
    );
  };

  // Helper function to get division labels for an array of division values
  const getDivisionLabels = (divValues: number[]) => {
    if (divValues.length === 0) return "";

    return divValues
      .map((divValue) => {
        const division = DIVISION_OPTIONS.find((div) => div.value === divValue);
        return division ? division.label : `Division ${divValue}`;
      })
      .join(", ");
  };

  // Helper function to get a short display of divisions (for badges)
  const getDivisionShortDisplay = (divValues: number[]) => {
    if (divValues.length === 0) return "";
    if (divValues.length === 1) {
      const division = DIVISION_OPTIONS.find(
        (div) => div.value === divValues[0]
      );
      return division ? division.label : `Division ${divValues[0]}`;
    }
    return `${divValues.length} Divisions`;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Athletics</h2>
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
            "Save"
          ) : (
            "Saved"
          )}
        </Button>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <Label className="text-sm font-medium">Collegiate Sports</Label>
          <span className="text-xs text-muted-foreground">
            {(preferences.collegiate || []).length}/5 sports added
          </span>
        </div>

        {preferences.collegiate && preferences.collegiate.length > 0 && (
          <div className="space-y-2">
            {preferences.collegiate.map((sport, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2 border rounded-md"
              >
                <div className="flex items-center gap-2">
                  <Badge className="text-sm py-1 px-2.5">
                    {getDivisionShortDisplay(sport.div)}
                  </Badge>
                  <span>{sport.sport}</span>
                  <Badge variant="outline" className="text-xs py-0.5 px-1.5">
                    {sport.gender}
                  </Badge>
                </div>
                <div className="flex items-center">
                  {/* Show division details on hover */}
                  {sport.div.length > 1 && (
                    <span className="text-xs text-muted-foreground mr-2 hidden sm:block">
                      {getDivisionLabels(sport.div)}
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeCollegiateSport(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Only show the form if less than 5 sports have been added */}
        {(preferences.collegiate || []).length < 5 ? (
          <div className="flex flex-col md:flex-row gap-4">
            <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
              <Label
                htmlFor="division"
                className="text-sm font-medium block md:mb-2"
              >
                Divisions (Select multiple)
              </Label>
              <Popover
                open={divisionPopoverOpen}
                onOpenChange={setDivisionPopoverOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between text-sm h-10 rounded-md"
                  >
                    {newCollegiateSport.div.length > 0
                      ? `${newCollegiateSport.div.length} division${
                          newCollegiateSport.div.length > 1 ? "s" : ""
                        } selected`
                      : "Select divisions..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0" align="start">
                  <Command className="w-full">
                    <CommandInput placeholder="Search divisions..." />
                    <CommandList>
                      <CommandEmpty>No division found.</CommandEmpty>
                      <CommandGroup>
                        {DIVISION_OPTIONS.map((div) => (
                          <CommandItem
                            key={div.value}
                            value={div.label}
                            className="text-sm flex items-center"
                            onSelect={() => toggleDivision(div.value)}
                          >
                            <div className="flex items-center space-x-2 mr-2">
                              <Checkbox
                                checked={newCollegiateSport.div.includes(
                                  div.value
                                )}
                                // onCheckedChange={() =>
                                //   toggleDivision(div.value)
                                // }
                                id={`div-${div.value}`}
                              />
                            </div>
                            <label
                              htmlFor={`div-${div.value}`}
                              className="flex-1 cursor-pointer"
                              onClick={() => toggleDivision(div.value)}
                            >
                              {div.label}
                            </label>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
              <Label
                htmlFor="sport"
                className="text-sm font-medium block md:mb-2"
              >
                Sport
              </Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between text-sm h-10 rounded-md"
                  >
                    {newCollegiateSport.sport
                      ? sportsOptions.find(
                          (sport) => sport.value === newCollegiateSport.sport
                        )?.label
                      : "Select sport..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0" align="start">
                  <Command className="w-full">
                    <CommandInput placeholder="Search sport..." />
                    <CommandList>
                      <CommandEmpty>No sport found.</CommandEmpty>
                      <CommandGroup>
                        {isFetchingSports ? (
                          <CommandItem disabled>Loading sports...</CommandItem>
                        ) : (
                          sportsOptions.map((sport) => (
                            <CommandItem
                              key={sport.value}
                              value={sport.value}
                              className="text-sm"
                              onSelect={() => {
                                setNewCollegiateSport((prev) => ({
                                  ...prev,
                                  sport: sport.value,
                                }));
                                // Close the popover after selection
                                document.body.click();
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  newCollegiateSport.sport === sport.value
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {sport.label}
                            </CommandItem>
                          ))
                        )}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="w-full md:w-[20%] md:self-end">
              <Button
                variant={
                  newCollegiateSport.div.length === 0 ||
                  !newCollegiateSport.sport
                    ? "outline"
                    : "default"
                }
                className="w-full text-sm h-10 rounded-full"
                onClick={addCollegiateSport}
                disabled={
                  newCollegiateSport.div.length === 0 ||
                  !newCollegiateSport.sport
                }
              >
                <Plus className="mr-2 h-5 w-5" />
                Add Sport
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-4 border border-dashed rounded-md text-center">
            <p className="text-muted-foreground">
              Maximum limit of 5 sports reached.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Remove a sport to add a different one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
