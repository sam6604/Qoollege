"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { X } from "lucide-react";

interface Option { value: string; label: string }

interface Props {
  labels: {
    sectionTitle: string;
    states: string;
    campusSetting: string;
    schoolSize: string;
    schoolType: string;
  };
  statesDirectory: Option[];
  campusSettings: Option[];
  schoolSizes: Option[];
  schoolTypes: Option[];
  selectedStates: string[];
  onChangeSelectedStates: (states: string[]) => void;
  campusSetting: string;
  onChangeCampusSetting: (v: string) => void;
  schoolSize: string;
  onChangeSchoolSize: (v: string) => void;
  schoolType: string;
  onChangeSchoolType: (v: string) => void;
  stateSuggestionCap: number;
}

export function InstitutionalPreferencesSection({
  labels,
  statesDirectory,
  campusSettings,
  schoolSizes,
  schoolTypes,
  selectedStates,
  onChangeSelectedStates,
  campusSetting,
  onChangeCampusSetting,
  schoolSize,
  onChangeSchoolSize,
  schoolType,
  onChangeSchoolType,
  stateSuggestionCap,
}: Props) {
  const [stateSearchTerm, setStateSearchTerm] = useState("");
  const [showStateDropdown, setShowStateDropdown] = useState(false);
  const stateDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (stateDropdownRef.current && !stateDropdownRef.current.contains(e.target as Node)) {
        setShowStateDropdown(false);
      }
    };
    if (showStateDropdown) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showStateDropdown]);

  const stateOptions = useMemo(() => {
    const lower = stateSearchTerm.toLowerCase();
    return statesDirectory
      .filter((s) => !selectedStates.includes(s.value) && (s.label.toLowerCase().includes(lower) || s.value.toLowerCase().includes(lower)))
      .slice(0, stateSuggestionCap);
  }, [statesDirectory, selectedStates, stateSearchTerm, stateSuggestionCap]);

  return (
    <div className="space-y-3">
      <Label className="text-xs font-medium">{labels.sectionTitle}</Label>
      <div className="border rounded-lg p-3">
        <div className="space-y-3">
          <div>
            <Label className="text-xs">{labels.states}</Label>
            <div className="relative" ref={stateDropdownRef}>
              <Input
                placeholder="Type to search and select states..."
                value={stateSearchTerm}
                onChange={(e) => setStateSearchTerm(e.target.value)}
                onFocus={() => setShowStateDropdown(true)}
                className="h-7 text-xs"
              />
              {showStateDropdown && stateSearchTerm && (
                <div className="absolute z-50 w-full mt-1 max-h-48 overflow-y-auto bg-white border rounded-lg shadow-lg">
                  {stateOptions.map((state) => (
                    <div
                      key={state.value}
                      className="px-3 py-2 text-xs hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                      onClick={() => {
                        if (!selectedStates.includes(state.value)) {
                          onChangeSelectedStates([...selectedStates, state.value]);
                        }
                        setStateSearchTerm("");
                        setShowStateDropdown(false);
                      }}
                    >
                      <div className="font-medium">{state.label}</div>
                      <div className="text-gray-500">({state.value})</div>
                    </div>
                  ))}
                  {stateOptions.length === 0 && (
                    <div className="px-3 py-2 text-xs text-gray-500">No states found</div>
                  )}
                </div>
              )}
            </div>
            {selectedStates.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selectedStates.map((state, index) => {
                  const stateData = statesDirectory.find((s) => s.value === state);
                  const stateLabel = stateData ? `${stateData.label} (${stateData.value})` : state;
                  return (
                    <Badge key={`${state}-${index}`} variant="secondary" className="text-xs">
                      {stateLabel}
                      <X
                        className="h-3 w-3 ml-1 cursor-pointer"
                        onClick={() => onChangeSelectedStates(selectedStates.filter((s) => s !== state))}
                      />
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <Label className="text-xs">{labels.campusSetting}</Label>
            <Select value={campusSetting} onValueChange={onChangeCampusSetting}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Select campus setting" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Preference</SelectItem>
                {campusSettings.map((setting) => (
                  <SelectItem key={setting.value} value={setting.value}>
                    {setting.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs">{labels.schoolSize}</Label>
            <Select value={schoolSize} onValueChange={onChangeSchoolSize}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Select school size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Preference</SelectItem>
                {schoolSizes.map((size) => (
                  <SelectItem key={size.value} value={size.value}>
                    {size.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs">{labels.schoolType}</Label>
            <Select value={schoolType} onValueChange={onChangeSchoolType}>
              <SelectTrigger className="h-7 text-xs">
                <SelectValue placeholder="Select school type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No Preference</SelectItem>
                {schoolTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>
    </div>
  );
}

export default InstitutionalPreferencesSection;



