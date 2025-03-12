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
import Loader from "@/components/ui/loader";
import { Skeleton } from "@/components/ui/skeleton";

interface Tag {
  id: string;
  name: string;
  selected: boolean;
}

export default function Interest({ onComplete, onBack }: any) {
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [tags, setTags] = useState<Tag[]>([]);

  // Fetch interests and user-selected interests
  useEffect(() => {
    const fetchInterests = async () => {
      setLoading(true);
      try {
        // Fetch all available interests
        const interestsResponse = await fetch(
          process.env.NEXT_PUBLIC_API_URL + `/api/v1/interests/`
        );
        if (!interestsResponse.ok) throw new Error("Failed to fetch interests");
        const interestsData = await interestsResponse.json();

        // Fetch user's selected interests
        const selectedResponse = await fetchWithAuth(
          process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/me`
        );
        if (!selectedResponse.ok)
          throw new Error("Failed to fetch user interests");
        const selectedData = await selectedResponse.json();

        // Create a set of selected IDs for quick lookup
        const selectedIds = new Set(
          selectedData.map((item: { id: string }) => item.id)
        );

        // Merge interests with selection status
        const mergedTags = interestsData.map(
          (item: { id: string; name: string }) => ({
            ...item,
            selected: selectedIds.has(item.id),
          })
        );

        setTags(mergedTags);
      } catch (error: any) {
        console.error("Error fetching interests:", error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchInterests();
  }, []);

  // Function to select an interest
  const selectInterest = async (tag: Tag) => {
    if (tag.selected) return; // Prevent re-selecting

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/preferences`,
        {
          method: "POST",
          body: JSON.stringify(formattedData),
        }
      );

      if (!response.ok) throw new Error("Failed to select interest");

      setTags(
        tags.map((t) => (t.id === tag.id ? { ...t, selected: true } : t))
      );
    } catch (error: any) {
      console.error("Error selecting interest:", error.message);
    }
  };

  // Function to unselect an interest
  const unselectInterest = async (tag: Tag) => {
    try {
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + `/api/v1/user-interest/unselect`,
        {
          method: "DELETE",
          body: JSON.stringify([tag.id]),
        }
      );

      if (!response.ok) throw new Error("Failed to unselect interest");

      setTags(
        tags.map((t) => (t.id === tag.id ? { ...t, selected: false } : t))
      );
    } catch (error: any) {
      console.error("Error unselecting interest:", error.message);
    }
  };

  // Function to toggle between selecting and unselecting
  const toggleTag = (tag: Tag) => {
    if (!tag.selected) {
      selectInterest(tag);
    } else {
      unselectInterest(tag);
    }
  };

  // Separate selected and unselected interests
  const selectedTags = tags.filter((tag) => tag.selected);
  const filteredTags = searchTerm
    ? tags.filter(
        (tag) =>
          !tag.selected &&
          tag.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : tags.filter((tag, index) => !tag.selected && index < 15);

  const handleNext = () => {
    if (selectedTags.length < 3) {
      toast.error("Select at least 3 interests before proceeding.");
      return;
    }
    onComplete({});
  };

  const SkeletonBadge = () => <Skeleton className="h-8 w-24 rounded-full" />

  return (
    <OnboardingCard
      heading="Interests"
      subHeading="Tell us about your interests"
      onNext={onComplete}
      onBack={onBack}
      isLoading={isLoading || isSubmitting}
      nextButtonText="Complete"
    >
      <div className="w-full max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* <div className="text-center space-y-2">
          <p className="text-gray-600 text-sm sm:text-base">
            Search your interests.
          </p>
        </div> */}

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

        {loading ? (
        <>
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Selected Interests</h3>
            <div className="flex flex-wrap gap-2">
              {[...Array(5)].map((_, index) => (
                <SkeletonBadge key={`selected-${index}`} />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Explore Interests</h3>
            <div className="flex flex-wrap gap-2">
              {[...Array(10)].map((_, index) => (
                <SkeletonBadge key={`explore-${index}`} />
              ))}
            </div>
          </div>
        </>
      ) : (
          <>
            {/* Selected Interests */}
            {tags.some((tag) => tag.selected) && (
              <div className="space-y-2">
                <h3 className="text-lg font-medium">Selected Interests</h3>
                <div className="flex flex-wrap gap-2">
                  {tags
                    .filter((tag) => tag.selected)
                    .map((tag) => (
                      <Button
                        variant="outline"
                        onClick={() => toggleTag(tag)}
                        className="rounded-full h-auto py-2 px-4 text-sm font-normal bg-[#4169E1] text-white hover:text-white border-transparent hover:bg-[#2851db]"
                        // disabled={isUpdating} // Disable while updating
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
            )}

            {/* Unselected Interests */}
            <div className="space-y-2">
              <h3 className="text-lg font-medium">Explore Interests</h3>
              {filteredTags.length > 0 ? (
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
              ) : (
                <p className="text-gray-500 text-sm">No Interests found with this keyword.</p>
              )}
            </div>
          </>
        )}
      </div>
    </OnboardingCard>
  );
}
