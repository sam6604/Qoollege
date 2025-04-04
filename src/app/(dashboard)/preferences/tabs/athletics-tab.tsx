"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Check, ChevronsUpDown, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import Loader from "@/components/ui/loader"
import type { PreferencesState, ProfessionalSport } from "@/types/preferences"
import { fetchWithAuth } from "@/lib/api"

const DIVISION_OPTIONS = [
  { value: "D1", label: "Division I" },
  { value: "D2", label: "Division II" },
  { value: "D3", label: "Division III" },
  { value: "NAIA", label: "NAIA" },
]

interface AthleticsTabProps {
  preferences: PreferencesState["athletics"]
  updatePreferences: <K extends keyof PreferencesState>(
    section: K,
    field: keyof PreferencesState[K],
    value: PreferencesState[K][keyof PreferencesState[K]],
  ) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
}

export default function AthleticsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
}: AthleticsTabProps) {
  const [newProfessionalSport, setNewProfessionalSport] = useState<ProfessionalSport>({
    div: "",
    sport: "",
  })
  const[other, setOther] = useState(false);

  // Fetch sports options using React Query
  const { data: sportsOptions = [], isLoading: isFetchingSports } = useQuery({
    queryKey: ["sports", "gender"],
    queryFn: async () => {
      // First API call: Get user profile to extract gender
      const userResponse = await fetchWithAuth("https://qooll-backend-152891327668.us-central1.run.app/api/v1/users/me")

      if (!userResponse.ok) {
        throw new Error("Failed to fetch user profile")
      }

      const userData = await userResponse.json()
      const gender = userData.gender || "male" // Default to male if gender is null
      if(gender==="other"){
        setOther(true);
      }
      
      const url = other ? 
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities_v1/AllAthletics` : 
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/universities_v1/AllAthletics?gender=${gender}`;

      const sportsResponse = await fetch(url);

      if (!sportsResponse.ok) {
        throw new Error("Failed to fetch sports options")
      }

      const sports: string[] = await sportsResponse.json()
      const sortedSports = sports.sort((a, b) => a.localeCompare(b))

      // Map the sorted sports to the desired format
      return sortedSports.map((sport) => ({
        value: sport.toLowerCase().replace(/\s+/g, "-").replace(/&/g, "and"),
        label: sport,
      }))
    },
  })

  const addProfessionalSport = () => {
    if (newProfessionalSport.div && newProfessionalSport.sport) {
      updatePreferences("athletics", "professional", [...preferences.professional, { ...newProfessionalSport }])
      setNewProfessionalSport({ div: "", sport: "" })
    }
  }

  const removeProfessionalSport = (index: number) => {
    updatePreferences(
      "athletics",
      "professional",
      preferences.professional.filter((_, i) => i !== index),
    )
  }

  const toggleGeneralSport = (sport: string) => {
    const currentSports = preferences.general
    updatePreferences(
      "athletics",
      "general",
      currentSports.includes(sport) ? currentSports.filter((s) => s !== sport) : [...currentSports, sport],
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Athletics</h2>
        <Button className="rounded-full" onClick={onSave} disabled={!hasChanges || isSaving}>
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
        <Label className="text-sm font-medium">Collegiate Sports</Label>

        {preferences.professional.length > 0 && (
          <div className="space-y-2">
            {preferences.professional.map((sport, index) => (
              <div key={index} className="flex items-center justify-between p-2 border rounded-md">
                <div className="flex items-center gap-2">
                  <Badge className="text-sm py-1 px-2.5">{sport.div}</Badge>
                  <span>{sportsOptions.find((s) => s.value === sport.sport)?.label || sport.sport}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeProfessionalSport(index)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-4">
          <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
            <Label htmlFor="division" className="text-sm font-medium block md:mb-2">
              Division
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
                  {newProfessionalSport.div
                    ? DIVISION_OPTIONS.find((div) => div.value === newProfessionalSport.div)?.label
                    : "Select division..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0" align="start">
                <Command className="w-full">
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
                            }))
                            // Close the popover after selection
                            document.body.click()
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              newProfessionalSport.div === div.value ? "opacity-100" : "opacity-0",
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

          <div className="space-y-2 md:space-y-0 w-full md:w-[40%]">
            <Label htmlFor="sport" className="text-sm font-medium block md:mb-2">
              Sport
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between text-sm h-10">
                  {newProfessionalSport.sport
                    ? sportsOptions.find((sport) => sport.value === newProfessionalSport.sport)?.label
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
                              setNewProfessionalSport((prev) => ({
                                ...prev,
                                sport: sport.value,
                              }))
                              // Close the popover after selection
                              document.body.click()
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                newProfessionalSport.sport === sport.value ? "opacity-100" : "opacity-0",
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
              variant={!newProfessionalSport.div || !newProfessionalSport.sport ? "outline" : "default"}
              className="w-full text-sm h-10 rounded-full"
              onClick={addProfessionalSport}
              disabled={!newProfessionalSport.div || !newProfessionalSport.sport}
            >
              <Plus className="mr-2 h-5 w-5" />
              Add Sport
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium">General Sports Interest</Label>
        {isFetchingSports ? (
          <div className="flex items-center justify-center py-4">
            <Loader />
            <span className="ml-2 text-sm text-muted-foreground">Loading sports...</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sportsOptions.map((sport) => (
              <Badge
                key={sport.value}
                variant={preferences.general.includes(sport.value) ? "default" : "outline"}
                className={`cursor-pointer text-sm py-1.5 px-3 ${
                  preferences.general.includes(sport.value) ? "" : "hover:bg-primary/10"
                }`}
                onClick={() => toggleGeneralSport(sport.value)}
              >
                {sport.label}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

