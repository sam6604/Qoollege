"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

interface Interest { id: string; name: string }
interface Sport { value: string; label: string }

interface Props {
  labels: { sectionTitle: string; extracurriculars: string; sports: string };
  interests: Interest[];
  sports: Sport[];
  selectedInterests: string[];
  onChangeSelectedInterests: (v: string[]) => void;
  selectedSports: string[];
  onChangeSelectedSports: (v: string[]) => void;
}

export function ActivitiesSportsSection({
  labels,
  interests,
  sports,
  selectedInterests,
  onChangeSelectedInterests,
  selectedSports,
  onChangeSelectedSports,
}: Props) {
  const [showInterestDropdown, setShowInterestDropdown] = useState(false);
  const [showSportDropdown, setShowSportDropdown] = useState(false);
  const [interestSearchTerm, setInterestSearchTerm] = useState("");
  const [sportSearchTerm, setSportSearchTerm] = useState("");
  const interestDropdownRef = useRef<HTMLDivElement>(null);
  const sportDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (interestDropdownRef.current && !interestDropdownRef.current.contains(e.target as Node)) {
        setShowInterestDropdown(false);
      }
      if (sportDropdownRef.current && !sportDropdownRef.current.contains(e.target as Node)) {
        setShowSportDropdown(false);
      }
    };
    if (showInterestDropdown || showSportDropdown) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showInterestDropdown, showSportDropdown]);

  const filteredInterests = useMemo(() => {
    const lower = interestSearchTerm.toLowerCase();
    return interests.filter((interest) => interest.name.toLowerCase().includes(lower));
  }, [interests, interestSearchTerm]);

  const filteredSports = useMemo(() => {
    const lower = sportSearchTerm.toLowerCase();
    return sports.filter((sport) => sport.label.toLowerCase().includes(lower));
  }, [sports, sportSearchTerm]);

  return (
    <div className="space-y-3">
      <Label className="text-xs font-medium">{labels.sectionTitle}</Label>
      <div className="border rounded-lg p-3">
        <div className="space-y-3">
          <div>
            <Label className="text-xs">{labels.extracurriculars}</Label>
            <div className="relative" ref={interestDropdownRef}>
              <button
                type="button"
                className="w-full h-7 px-3 text-xs text-left bg-white border border-input rounded-md hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 flex items-center justify-between"
                onClick={() => setShowInterestDropdown(!showInterestDropdown)}
              >
                <span className="text-muted-foreground">
                  {selectedInterests.length > 0 ? `${selectedInterests.length} selected` : "Select interests..."}
                </span>
                <svg className="w-4 h-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <polyline points="6,9 12,15 18,9"></polyline>
                </svg>
              </button>
              {showInterestDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg">
                  <div className="p-2 border-b">
                    <Input
                      placeholder="Search interests..."
                      value={interestSearchTerm}
                      onChange={(e) => setInterestSearchTerm(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredInterests.length > 0 ? (
                      filteredInterests.map((interest) => (
                        <div
                          key={interest.id}
                          className={`px-3 py-2 hover:bg-gray-100 cursor-pointer text-xs flex items-center justify-between ${
                            selectedInterests.includes(interest.name) ? "bg-blue-50 text-blue-700" : ""
                          }`}
                          onClick={() => {
                            if (!selectedInterests.includes(interest.name)) {
                              onChangeSelectedInterests([...selectedInterests, interest.name].sort((a, b) => a.localeCompare(b)));
                            }
                            setInterestSearchTerm("");
                          }}
                        >
                          <span>{interest.name}</span>
                          {selectedInterests.includes(interest.name) && (
                            <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-gray-500 text-xs">No matching interests found</div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {selectedInterests.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selectedInterests.map((interest, index) => (
                  <Badge key={`${interest}-${index}`} variant="secondary" className="text-xs">
                    {interest}
                    <X
                      className="h-3 w-3 ml-1 cursor-pointer"
                      onClick={() => onChangeSelectedInterests(selectedInterests.filter((i) => i !== interest))}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div>
            <Label className="text-xs">{labels.sports}</Label>
            <div className="relative" ref={sportDropdownRef}>
              <button
                type="button"
                className="w-full h-7 px-3 text-xs text-left bg-white border border-input rounded-md hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 flex items-center justify-between"
                onClick={() => setShowSportDropdown(!showSportDropdown)}
              >
                <span className="text-muted-foreground">
                  {selectedSports.length > 0 ? `${selectedSports.length} selected` : "Select sports..."}
                </span>
                <svg className="w-4 h-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <polyline points="6,9 12,15 18,9"></polyline>
                </svg>
              </button>
              {showSportDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg">
                  <div className="p-2 border-b">
                    <Input
                      placeholder="Search sports..."
                      value={sportSearchTerm}
                      onChange={(e) => setSportSearchTerm(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredSports.length > 0 ? (
                      filteredSports.map((sport) => (
                        <div
                          key={sport.value}
                          className={`px-3 py-2 hover:bg-gray-100 cursor-pointer text-xs flex items-center justify-between ${
                            selectedSports.includes(sport.value) ? "bg-blue-50 text-blue-700" : ""
                          }`}
                          onClick={() => {
                            if (!selectedSports.includes(sport.value)) {
                              const newSports = [...selectedSports, sport.value];
                              const sortedSports = newSports.sort((a, b) => {
                                const sportA = sports.find((s) => s.value === a)?.label || a;
                                const sportB = sports.find((s) => s.value === b)?.label || b;
                                return sportA.localeCompare(sportB);
                              });
                              onChangeSelectedSports(sortedSports);
                            }
                            setSportSearchTerm("");
                          }}
                        >
                          <span>{sport.label}</span>
                          {selectedSports.includes(sport.value) && (
                            <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-gray-500 text-xs">No matching sports found</div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {selectedSports.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selectedSports.map((sport, index) => {
                  const sportLabel = sports.find((s) => s.value === sport)?.label || sport;
                  return (
                    <Badge key={`${sport}-${index}`} variant="secondary" className="text-xs">
                      {sportLabel}
                      <X
                        className="h-3 w-3 ml-1 cursor-pointer"
                        onClick={() => onChangeSelectedSports(selectedSports.filter((s) => s !== sport))}
                      />
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ActivitiesSportsSection;



