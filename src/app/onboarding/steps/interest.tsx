"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import OnboardingCard from "@/components/onboarding/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import type {
  PreferencesState,
  PreferencesData,
  ProfessionalSport,
} from "@/types/preferences";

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

const CAMPUS_SIZE_OPTIONS = [
  { value: "S", label: "Small (< 5,000 students)" },
  { value: "M", label: "Medium (5,000 - 15,000 students)" },
  { value: "L", label: "Large (> 15,000 students)" },
];

const LOCAL_AMENITIES_OPTIONS = [
  { value: "Public Transportation", label: "Public Transportation" },
  { value: "Dining Options", label: "Dining Options" },
  { value: "Cultural Venues", label: "Cultural Venues" },
  { value: "Shopping Centers", label: "Shopping Centers" },
  { value: "Parks and Recreation", label: "Parks and Recreation" },
  { value: "Healthcare Facilities", label: "Healthcare Facilities" },
];

const MAJOR_OPTIONS = [
  { value: "CSE", label: "Computer Science & Engineering" },
  { value: "IPE", label: "Industrial & Production Engineering" },
  { value: "BUS", label: "Business Administration" },
  { value: "MED", label: "Medicine" },
  { value: "LAW", label: "Law" },
  { value: "ART", label: "Fine Arts" },
  { value: "HUM", label: "Humanities" },
  { value: "SCI", label: "Natural Sciences" },
  { value: "ENG", label: "Engineering" },
];

const LAB_FACILITIES_OPTIONS = [
  { value: "Technology", label: "Technology" },
  { value: "Engineering", label: "Engineering" },
  { value: "Science", label: "Science" },
  { value: "Medical", label: "Medical" },
  { value: "Art", label: "Art" },
];

const GENDER_PARTICIPATION_OPTIONS = [
  { value: "Co-ed", label: "Co-ed" },
  { value: "Women Only", label: "Women Only" },
  { value: "Men Only", label: "Men Only" },
];

const SPORTS_OPTIONS = [
  { value: "soccer", label: "Soccer" },
  { value: "basketball", label: "Basketball" },
  { value: "football", label: "Football" },
  { value: "baseball", label: "Baseball" },
  { value: "volleyball", label: "Volleyball" },
  { value: "tennis", label: "Tennis" },
  { value: "swimming", label: "Swimming" },
  { value: "track", label: "Track & Field" },
];

const DIVISION_OPTIONS = [
  { value: "D1", label: "Division I" },
  { value: "D2", label: "Division II" },
  { value: "D3", label: "Division III" },
  { value: "NAIA", label: "NAIA" },
];

interface PreferencesProps {
  onComplete: (data: PreferencesData) => void;
  onBack: () => void;
  data?: PreferencesData;
  isLoading: boolean;
}

export default function Preferences({
  onComplete,
  onBack,
  data,
  isLoading,
}: PreferencesProps) {
  const [preferences, setPreferences] = useState<PreferencesState>({
    geography: {
      state: data?.geography?.state || "",
      urbanRural: data?.geography?.urbanRural || "",
      localAmenities: data?.geography?.localAmenities || [],
      campusSize: data?.geography?.campusSize || "",
    },
    academics: {
      major: data?.academics?.major || [],
    },
    financialData: {
      budget: data?.financialData?.budget || 50000,
      scholarships: data?.financialData?.scholarships || false,
    },
    campusFacilities: {
      dormFacilities: data?.campusFacilities?.dormFacilities || false,
      cafeteria: data?.campusFacilities?.cafeteria || false,
      library: data?.campusFacilities?.library || false,
      commuteServices: data?.campusFacilities?.commuteServices || false,
      labfacilities: data?.campusFacilities?.labfacilities || [],
    },
    demographic: {
      genderParticipation:
        data?.demographic?.genderParticipation ||
        data?.Demographic?.genderParticipation ||
        "",
    },
    athletics: {
      professional: data?.athletics?.professional || [],
      general: data?.athletics?.general || [],
    },
  });

  const [newProfessionalSport, setNewProfessionalSport] =
    useState<ProfessionalSport>({
      div: "",
      sport: "",
    });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      // Format the data for submission
      const formattedData: PreferencesData = {
        ...preferences,
        // Ensure demographic is capitalized to match the expected format
        Demographic: preferences.demographic,
      };

      // Remove the lowercase demographic key
      if (formattedData.demographic) {
        delete formattedData.demographic;
      }

      // Send the data to the server
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/preferences`,
        {
          method: "POST",
          body: JSON.stringify(formattedData),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to save preferences");
      }

      toast.success("Preferences saved successfully!");
      onComplete(formattedData);
    } catch (error) {
      console.error("Error saving preferences:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to save preferences"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const updatePreferences = <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]]
  ) => {
    setPreferences((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value,
      },
    }));
  };

  const addProfessionalSport = () => {
    if (newProfessionalSport.div && newProfessionalSport.sport) {
      setPreferences((prev) => ({
        ...prev,
        athletics: {
          ...prev.athletics,
          professional: [
            ...prev.athletics.professional,
            { ...newProfessionalSport },
          ],
        },
      }));
      setNewProfessionalSport({ div: "", sport: "" });
    }
  };

  const removeProfessionalSport = (index: number) => {
    setPreferences((prev) => ({
      ...prev,
      athletics: {
        ...prev.athletics,
        professional: prev.athletics.professional.filter((_, i) => i !== index),
      },
    }));
  };

  const toggleGeneralSport = (sport: string) => {
    setPreferences((prev) => {
      const currentSports = prev.athletics.general;
      return {
        ...prev,
        athletics: {
          ...prev.athletics,
          general: currentSports.includes(sport)
            ? currentSports.filter((s) => s !== sport)
            : [...currentSports, sport],
        },
      };
    });
  };

  return (
    <OnboardingCard
      heading="Your Preferences"
      subHeading="Help us understand what you're looking for in a college."
      onNext={handleSubmit}
      onBack={onBack}
      isLoading={isLoading || isSubmitting}
      nextButtonText="Complete"
    >
      <div className="space-y-6 mt-8">
        <Accordion
          type="single"
          collapsible
          defaultValue="geography"
          className="w-full"
        >
          {/* Geography Section */}
          <AccordionItem value="geography">
            <AccordionTrigger className="text-xl font-medium">
              Location Preferences
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="state" className="text-base">
                    Preferred State
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        className="w-full justify-between text-sm h-10"
                      >
                        {preferences.geography.state
                          ? STATES.find(
                              (state) =>
                                state.value === preferences.geography.state
                            )?.label
                          : "Select state..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search state..." />
                        <CommandList>
                          <CommandEmpty>No state found.</CommandEmpty>
                          <CommandGroup className="max-h-60 overflow-y-auto">
                            {STATES.map((state) => (
                              <CommandItem
                                key={state.value}
                                value={state.value}
                                className="text-sm"
                                onSelect={() => {
                                  updatePreferences(
                                    "geography",
                                    "state",
                                    state.value
                                  );
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    preferences.geography.state === state.value
                                      ? "opacity-100"
                                      : "opacity-0"
                                  )}
                                />
                                {state.label}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="urbanRural" className="text-base">
                    Environment
                  </Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        className="w-full justify-between text-sm h-10"
                      >
                        {preferences.geography.urbanRural ||
                          "Select environment..."}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search environment..." />
                        <CommandList>
                          <CommandEmpty>No option found.</CommandEmpty>
                          <CommandGroup>
                            {URBAN_RURAL_OPTIONS.map((option) => (
                              <CommandItem
                                key={option.value}
                                value={option.value}
                                className="text-sm"
                                onSelect={() => {
                                  updatePreferences(
                                    "geography",
                                    "urbanRural",
                                    option.value
                                  );
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    preferences.geography.urbanRural ===
                                      option.value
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

              <div className="space-y-2">
                <Label className="text-base">Local Amenities</Label>
                <div className="flex flex-wrap gap-2">
                  {LOCAL_AMENITIES_OPTIONS.map((amenity) => (
                    <Badge
                      key={amenity.value}
                      variant={
                        preferences.geography.localAmenities.includes(
                          amenity.value
                        )
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer text-sm py-1.5 px-3"
                      onClick={() => {
                        const current = preferences.geography.localAmenities;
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="campusSize" className="text-base">
                  Campus Size
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between text-sm h-10"
                    >
                      {preferences.geography.campusSize
                        ? CAMPUS_SIZE_OPTIONS.find(
                            (size) =>
                              size.value === preferences.geography.campusSize
                          )?.label
                        : "Select campus size..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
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
                                  preferences.geography.campusSize ===
                                    option.value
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
            </AccordionContent>
          </AccordionItem>

          {/* Academics Section */}
          <AccordionItem value="academics">
            <AccordionTrigger className="text-xl font-medium">
              Academic Interests
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label className="text-base">Preferred Majors</Label>
                <div className="flex flex-wrap gap-2">
                  {MAJOR_OPTIONS.map((major) => (
                    <Badge
                      key={major.value}
                      variant={
                        preferences.academics.major.includes(major.value)
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer text-sm py-1.5 px-3 hover:opacity-90 transition-opacity"
                      onClick={() => {
                        const current = preferences.academics.major;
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
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Financial Section */}
          <AccordionItem value="financial">
            <AccordionTrigger className="text-xl font-medium">
              Financial Considerations
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label htmlFor="budget" className="text-base">
                      Annual Budget
                    </Label>
                    <span className="text-base text-muted-foreground">
                      ${preferences.financialData.budget.toLocaleString()}
                    </span>
                  </div>
                  <Slider
                    id="budget"
                    min={10000}
                    max={100000}
                    step={1000}
                    value={[preferences.financialData.budget]}
                    onValueChange={(value) => {
                      updatePreferences("financialData", "budget", value[0]);
                    }}
                  />
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>$10,000</span>
                    <span>$100,000</span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <Switch
                    id="scholarships"
                    className="h-5 w-9"
                    checked={preferences.financialData.scholarships}
                    onCheckedChange={(checked) => {
                      updatePreferences(
                        "financialData",
                        "scholarships",
                        checked
                      );
                    }}
                  />
                  <Label htmlFor="scholarships" className="text-base">
                    Interested in scholarships
                  </Label>
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Campus Facilities Section */}
          <AccordionItem value="facilities">
            <AccordionTrigger className="text-xl font-medium">
              Campus Facilities
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="dormFacilities"
                      className="h-5 w-5"
                      checked={preferences.campusFacilities.dormFacilities}
                      onCheckedChange={(checked) => {
                        updatePreferences(
                          "campusFacilities",
                          "dormFacilities",
                          !!checked
                        );
                      }}
                    />
                    <Label htmlFor="dormFacilities" className="text-base">
                      Dorm Facilities
                    </Label>
                  </div>

                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="cafeteria"
                      className="h-5 w-5"
                      checked={preferences.campusFacilities.cafeteria}
                      onCheckedChange={(checked) => {
                        updatePreferences(
                          "campusFacilities",
                          "cafeteria",
                          !!checked
                        );
                      }}
                    />
                    <Label htmlFor="cafeteria" className="text-base">
                      Cafeteria
                    </Label>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="library"
                      className="h-5 w-5"
                      checked={preferences.campusFacilities.library}
                      onCheckedChange={(checked) => {
                        updatePreferences(
                          "campusFacilities",
                          "library",
                          !!checked
                        );
                      }}
                    />
                    <Label htmlFor="library" className="text-base">
                      Library
                    </Label>
                  </div>

                  <div className="flex items-center space-x-3">
                    <Checkbox
                      id="commuteServices"
                      className="h-5 w-5"
                      checked={preferences.campusFacilities.commuteServices}
                      onCheckedChange={(checked) => {
                        updatePreferences(
                          "campusFacilities",
                          "commuteServices",
                          !!checked
                        );
                      }}
                    />
                    <Label htmlFor="commuteServices" className="text-base">
                      Commute Services
                    </Label>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-base">Lab Facilities</Label>
                <div className="flex flex-wrap gap-2">
                  {LAB_FACILITIES_OPTIONS.map((lab) => (
                    <Badge
                      key={lab.value}
                      variant={
                        preferences.campusFacilities.labfacilities.includes(
                          lab.value
                        )
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer text-sm py-1.5 px-3 hover:opacity-90 transition-opacity"
                      onClick={() => {
                        const current =
                          preferences.campusFacilities.labfacilities;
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
              </div>
            </AccordionContent>
          </AccordionItem>

          {/* Demographics Section */}
          <AccordionItem value="demographics">
            <AccordionTrigger className="text-xl font-medium">
              Demographics
            </AccordionTrigger>
            <AccordionContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="genderParticipation" className="text-base">
                  Gender Participation
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      className="w-full justify-between text-sm h-10"
                    >
                      {preferences.demographic.genderParticipation ||
                        "Select option..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command>
                      <CommandInput placeholder="Search options..." />
                      <CommandList>
                        <CommandEmpty>No option found.</CommandEmpty>
                        <CommandGroup>
                          {GENDER_PARTICIPATION_OPTIONS.map((option) => (
                            <CommandItem
                              key={option.value}
                              value={option.value}
                              className="text-sm"
                              onSelect={() => {
                                updatePreferences(
                                  "demographic",
                                  "genderParticipation",
                                  option.value
                                );
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  preferences.demographic
                                    .genderParticipation === option.value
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
            </AccordionContent>
          </AccordionItem>

          {/* Athletics Section */}
          <AccordionItem value="athletics">
            <AccordionTrigger className="text-xl font-medium">
              Athletics
            </AccordionTrigger>
            <AccordionContent className="space-y-6 pt-4">
              <div className="space-y-4">
                <Label className="text-base">Professional Sports</Label>

                {preferences.athletics.professional.length > 0 && (
                  <div className="space-y-2">
                    {preferences.athletics.professional.map((sport, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-2 border rounded-md"
                      >
                        <div className="flex items-center gap-2">
                          <Badge className="text-sm py-1 px-2.5">
                            {sport.div}
                          </Badge>
                          <span>
                            {SPORTS_OPTIONS.find((s) => s.value === sport.sport)
                              ?.label || sport.sport}
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeProfessionalSport(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="division" className="text-base">
                      Division
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-full justify-between text-sm h-10"
                        >
                          {newProfessionalSport.div
                            ? DIVISION_OPTIONS.find(
                                (div) => div.value === newProfessionalSport.div
                              )?.label
                            : "Select division..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Search division..." />
                          <CommandList>
                            <CommandEmpty>No division found.</CommandEmpty>
                            <CommandGroup>
                              {DIVISION_OPTIONS.map((div) => (
                                <CommandItem
                                  key={div.value}
                                  value={div.value}
                                  className="text-sm"
                                  onSelect={() => {
                                    setNewProfessionalSport((prev) => ({
                                      ...prev,
                                      div: div.value,
                                    }));
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      newProfessionalSport.div === div.value
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  {div.label}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sport" className="text-base">
                      Sport
                    </Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          className="w-full justify-between text-sm h-10"
                        >
                          {newProfessionalSport.sport
                            ? SPORTS_OPTIONS.find(
                                (sport) =>
                                  sport.value === newProfessionalSport.sport
                              )?.label
                            : "Select sport..."}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Search sport..." />
                          <CommandList>
                            <CommandEmpty>No sport found.</CommandEmpty>
                            <CommandGroup>
                              {SPORTS_OPTIONS.map((sport) => (
                                <CommandItem
                                  key={sport.value}
                                  value={sport.value}
                                  className="text-sm"
                                  onSelect={() => {
                                    setNewProfessionalSport((prev) => ({
                                      ...prev,
                                      sport: sport.value,
                                    }));
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      newProfessionalSport.sport === sport.value
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  {sport.label}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                <Button
                  variant="outline"
                  className="w-full text-sm h-10"
                  onClick={addProfessionalSport}
                  disabled={
                    !newProfessionalSport.div || !newProfessionalSport.sport
                  }
                >
                  <Plus className="mr-2 h-5 w-5" />
                  Add Professional Sport
                </Button>
              </div>

              <div className="space-y-2">
                <Label className="text-base">General Sports Interest</Label>
                <div className="flex flex-wrap gap-2">
                  {SPORTS_OPTIONS.map((sport) => (
                    <Badge
                      key={sport.value}
                      variant={
                        preferences.athletics.general.includes(sport.value)
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer text-sm py-1.5 px-3 hover:opacity-90 transition-opacity"
                      onClick={() => toggleGeneralSport(sport.value)}
                    >
                      {sport.label}
                    </Badge>
                  ))}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
    </OnboardingCard>
  );
}
