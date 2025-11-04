"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

export interface ThemeLite {
  theme: string;
  cip_codes?: (string | number)[];
}

export interface StudentProfileConfig {
  gpa: number;
  sat_composite: number;
  act_composite: number;
}

interface Props {
  labels: {
    sectionTitle: string;
    gpa: string;
    tests: string;
    majors: string;
  };
  testBounds: { sat: { min: number; max: number }; act: { min: number; max: number } };
  studentProfile: StudentProfileConfig;
  onChangeStudentProfile: (profile: StudentProfileConfig) => void;
  themes: ThemeLite[];
  selectedMajors: string[];
  onChangeSelectedMajors: (majors: string[]) => void;
}

export function AcademicProfileSection({
  labels,
  testBounds,
  studentProfile,
  onChangeStudentProfile,
  themes,
  selectedMajors,
  onChangeSelectedMajors,
}: Props) {
  const [showMajorDropdown, setShowMajorDropdown] = useState(false);
  const [majorSearchTerm, setMajorSearchTerm] = useState("");
  const majorDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (majorDropdownRef.current && !majorDropdownRef.current.contains(e.target as Node)) {
        setShowMajorDropdown(false);
      }
    };
    if (showMajorDropdown) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showMajorDropdown]);

  const filteredThemes = useMemo(() => {
    return [...themes]
      .filter(
        (theme) =>
          !selectedMajors.includes(theme.theme) &&
          (theme.theme.toLowerCase().includes(majorSearchTerm.toLowerCase()) ||
            (theme.cip_codes &&
              theme.cip_codes.some((code) => String(code).toLowerCase().includes(majorSearchTerm.toLowerCase()))))
      )
      .sort((a, b) => {
        const aCip = a.cip_codes && a.cip_codes.length > 0 ? String(a.cip_codes[0]) : "";
        const bCip = b.cip_codes && b.cip_codes.length > 0 ? String(b.cip_codes[0]) : "";
        if (aCip && bCip) return aCip.localeCompare(bCip);
        if (aCip && !bCip) return -1;
        if (!aCip && bCip) return 1;
        return a.theme.localeCompare(b.theme);
      });
  }, [themes, selectedMajors, majorSearchTerm]);

  return (
    <div className="space-y-3">
      <Label className="text-xs font-medium">{labels.sectionTitle}</Label>
      <div className="border rounded-lg p-3">
        <div className="space-y-3 mb-3">
          <div>
            <Label className="text-xs">{labels.gpa}</Label>
            <Input
              type="number"
              value={studentProfile.gpa}
              onChange={(e) => onChangeStudentProfile({ ...studentProfile, gpa: parseFloat(e.target.value) || 0 })}
              min={0}
              max={4.0}
              step={0.1}
              className="h-6 text-xs font-semibold"
            />
          </div>

          <div>
            <Label className="text-xs mb-2 block">{labels.tests}</Label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">SAT</Label>
                <Input
                  type="number"
                  value={studentProfile.sat_composite}
                  onChange={(e) =>
                    onChangeStudentProfile({ ...studentProfile, sat_composite: parseInt(e.target.value) || 0 })
                  }
                  min={testBounds.sat.min}
                  max={testBounds.sat.max}
                  className="h-6 text-xs font-semibold"
                />
              </div>
              <div>
                <Label className="text-xs">ACT</Label>
                <Input
                  type="number"
                  value={studentProfile.act_composite}
                  onChange={(e) =>
                    onChangeStudentProfile({ ...studentProfile, act_composite: parseInt(e.target.value) || 0 })
                  }
                  min={testBounds.act.min}
                  max={testBounds.act.max}
                  className="h-6 text-xs font-semibold"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <Label className="text-xs">{labels.majors}</Label>
            <div className="relative" ref={majorDropdownRef}>
              <button
                type="button"
                className="w-full h-7 px-3 text-xs text-left bg-white border border-input rounded-md hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 flex items-center justify-between"
                onClick={() => setShowMajorDropdown(!showMajorDropdown)}
              >
                <span className="text-muted-foreground">Select majors...</span>
                <svg className="w-4 h-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <polyline points="6,9 12,15 18,9"></polyline>
                </svg>
              </button>
              {showMajorDropdown && (
                <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg">
                  <div className="p-2 border-b">
                    <Input
                      placeholder="Search majors..."
                      value={majorSearchTerm}
                      onChange={(e) => setMajorSearchTerm(e.target.value)}
                      className="h-7 text-xs"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {filteredThemes.map((theme, index) => (
                      <div
                        key={`${theme.theme}-${index}`}
                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-xs flex items-center justify-between"
                        onClick={() => {
                          if (!selectedMajors.includes(theme.theme)) {
                            onChangeSelectedMajors([...selectedMajors, theme.theme]);
                          }
                          setMajorSearchTerm("");
                        }}
                      >
                        <div className="font-medium">{theme.theme}</div>
                        <div className="text-gray-500">
                          {theme.cip_codes && theme.cip_codes.length > 0 && `(${theme.cip_codes[0]})`}
                        </div>
                      </div>
                    ))}
                    {filteredThemes.length === 0 && (
                      <div className="px-3 py-2 text-gray-500 text-xs">No matching majors found</div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {selectedMajors.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {selectedMajors.map((major, index) => {
                  const theme = themes.find((t) => t.theme === major);
                  const cipCode = theme && theme.cip_codes && theme.cip_codes.length > 0 ? theme.cip_codes[0] : null;
                  return (
                    <Badge key={`${major}-${index}`} variant="secondary" className="text-xs">
                      {major} {cipCode && `(${cipCode})`}
                      <X
                        className="h-3 w-3 ml-1 cursor-pointer"
                        onClick={() => onChangeSelectedMajors(selectedMajors.filter((m) => m !== major))}
                      />
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <input type="checkbox" id="isRigor" className="h-3 w-3" />
            <Label htmlFor="isRigor" className="text-xs">
              Is Rigor (10%)
            </Label>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AcademicProfileSection;



