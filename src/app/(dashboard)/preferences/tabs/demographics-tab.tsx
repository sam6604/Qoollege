"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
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
import type { PreferencesState } from "@/types/preferences";

const GENDER_PARTICIPATION_OPTIONS = [
  { value: "Co-ed", label: "Co-ed" },
  { value: "Women Only", label: "Women Only" },
  { value: "Men Only", label: "Men Only" },
];

interface DemographicsTabProps {
  preferences: PreferencesState["demographic"];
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

export default function DemographicsTab({
  preferences,
  updatePreferences,
  onSave,
  hasChanges,
  isSaving,
  isReadOnly = false,
}: DemographicsTabProps) {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Demographics</h2>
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
        <Label htmlFor="genderParticipation" className="text-sm font-medium">
          Gender Participation
        </Label>
        <br />
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              className="w-full max-w-[300px] justify-between text-sm h-10"
            >
              {preferences.genderParticipation || "Select option..."}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-0" align="start">
            <Command className="w-full">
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
                          preferences.genderParticipation === option.value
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
  );
}
