"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  University,
  UniversityFieldSource,
  CostPerCreditSchema,
  CostPerCredit,
  AcademicInfo,
  AdmissionAndGraduationRatesSchema,
} from "@/types/admin-universtiy";
import { parseISO, format } from "date-fns";
import { ExternalLink } from "lucide-react";
import SourcesPopover from "@/components/admin/universities/sources-popover";
import { getSources } from "../university-form";
import { DayMonthPicker } from "@/components/ui/day-month-picker";
import { ensureUrlProtocol } from "@/lib/utils";
import { useEffect, useState, useCallback } from "react";
interface AcademicsTabProps {
  university: University;
  universitySourceData: UniversityFieldSource[];
  updateUniversityData: (
    section: keyof University,
    value: string | number | boolean | null
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

// Standard ownership options
const STANDARD_OWNERSHIP_OPTIONS = [
  { value: "public", label: "Public" },
  { value: "private", label: "Private" },
  { value: "private-non-profit", label: "Private Non-Profit" },
  { value: "for-profit", label: "For-Profit" },
  { value: "proprietary", label: "Proprietary" },
];

// Function to normalize ownership values from backend
const normalizeOwnership = (ownership: string | null | undefined): string => {
  if (!ownership) return "";

  const normalized = ownership.toLowerCase().trim();

  // Handle common variations
  const mappings: Record<string, string> = {
    "private nonprofit": "private-non-profit",
    "private non-profit": "private-non-profit",
    "private non profit": "private-non-profit",
    privatenonprofit: "private-non-profit",
    private_nonprofit: "private-non-profit",
    private_non_profit: "private-non-profit",
    nonprofit: "private-non-profit",
    "non-profit": "private-non-profit",
    forprofit: "for-profit",
    for_profit: "for-profit",
    "for profit": "for-profit",
  };

  return mappings[normalized] || ownership;
};

// Get available ownership options including the current value if it's not standard
const getOwnershipOptions = (currentValue: string | null | undefined) => {
  const normalizedCurrent = normalizeOwnership(currentValue);
  const standardValues = STANDARD_OWNERSHIP_OPTIONS.map((opt) => opt.value);

  // If the current value (after normalization) isn't in standard options, add it
  if (
    normalizedCurrent &&
    !standardValues.includes(normalizedCurrent) &&
    currentValue
  ) {
    return [
      ...STANDARD_OWNERSHIP_OPTIONS,
      {
        value: currentValue,
        label: currentValue.charAt(0).toUpperCase() + currentValue.slice(1),
      },
    ];
  }

  return STANDARD_OWNERSHIP_OPTIONS;
};

export default function AcademicsTab({
  university,
  updateUniversityData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving,
}: AcademicsTabProps) {
  const [
    admissionAndGraduationRatesErrors,
    setAdmissionAndGraduationRatesErrors,
  ] = useState<Partial<Record<keyof AcademicInfo, string>>>({});

  // Get the normalized value for the select
  const currentOwnership = university.ownership;
  const normalizedOwnership = normalizeOwnership(currentOwnership);
  const ownershipOptions = getOwnershipOptions(currentOwnership);

  // Use the original value if it exists, otherwise use normalized
  const selectValue = currentOwnership || "";

  // Helper function to parse date strings to Date objects
  const parseDate = (dateString: string | null): Date | null => {
    if (!dateString) return null;
    try {
      return parseISO(dateString);
    } catch (error) {
      console.error("Invalid date format:", error);
      return null;
    }
  };

  useEffect(() => {
    const result = AdmissionAndGraduationRatesSchema.safeParse({
      admission_rate: university.admission_rate,
      graduation_rate: university.graduation_rate,
    });
    if (!result.success) {
      const formatted = result.error.format();
      setAdmissionAndGraduationRatesErrors((prev) => ({
        ...prev,
        admission_rate: formatted.admission_rate?._errors?.[0],
        graduation_rate: formatted.graduation_rate?._errors?.[0],
      }));
    } else {
      setAdmissionAndGraduationRatesErrors((prev) => ({
        ...prev,
        admission_rate: undefined,
        graduation_rate: undefined,
      }));
    }
  }, [university.admission_rate, university.graduation_rate]);

  // Helper function to format Date objects to ISO strings
  const formatDate = (date: Date): string => {
    return format(date, "yyyy-MM-dd");
  };

  // Handle date changes
  const handleDateChange = (field: keyof University) => (date: Date) => {
    updateUniversityData(field, formatDate(date));
  };

  const boundGetSources = (field: string) =>
    getSources(field, universitySourceData);

  const commonAppUrl = ensureUrlProtocol(university.common_app_url || "");
  const institutionUrl = ensureUrlProtocol(university.institution_url || "");

  return (
    <>
      <div className="space-y-6 w-full">
      <div className="flex w-full gap-5">
        <Card className="w-full">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Application Methods</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="common-app">
                    Common App URL
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="common-app"
                      className="text-xs h-8"
                      value={university.common_app_url || ""}
                      onChange={(e) =>
                        updateUniversityData("common_app_url", e.target.value)
                      }
                      placeholder="Enter Common App URL"
                    />

                    {commonAppUrl ? (
                      <a
                        href={commonAppUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button type="button" className="h-8">
                          Open <ExternalLink />
                        </Button>
                      </a>
                    ) : (
                      <Button type="button" className="h-8" disabled>
                        Open <ExternalLink />
                      </Button>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Common App URL"
                      sources={boundGetSources(
                        "academics.application_methods.common_app_url"
                      )}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="institution-url">
                    Institution Application URL
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="institution-url"
                      className="text-xs h-8"
                      value={university.institution_url || ""}
                      onChange={(e) =>
                        updateUniversityData("institution_url", e.target.value)
                      }
                      placeholder="Enter institution application URL"
                    />
                    {institutionUrl ? (
                      <a
                        href={institutionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button type="button" className="h-8">
                          Open <ExternalLink />
                        </Button>
                      </a>
                    ) : (
                      <Button type="button" disabled className="h-8">
                        Open <ExternalLink />
                      </Button>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Institution URL"
                      sources={boundGetSources(
                        "academics.application_methods.ins_url"
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* <Card className="w-[20%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Tuition</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="in-state-tuition">
                    In-State Tuition ($)
                  </Label>
                  <Input
                    id="in-state-tuition"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    step="100"
                    value={university.tuition_in_state || ""}
                    onChange={(e) =>
                      updateUniversityData(
                        "tuition_in_state",
                        e.target.value ? Number.parseInt(e.target.value) : null
                      )
                    }
                    placeholder="Enter in-state tuition"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Tuition"
                      sources={boundGetSources("academics.tuition.tuition_in_state")}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="out-of-state-tuition">
                    Out-of-State Tuition ($)
                  </Label>
                  <Input
                    id="out-of-state-tuition"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    step="100"
                    value={university.tuition_out_of_state || ""}
                    onChange={(e) =>
                      updateUniversityData(
                        "tuition_out_of_state",
                        e.target.value ? Number.parseInt(e.target.value) : null
                      )
                    }
                    placeholder="Enter out-of-state tuition"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Tuition"
                      sources={boundGetSources("academics.tuition.tuition_out_of_state")}
                    />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card> */}
      </div>

      <div className="flex w-full gap-5">
        <Card className="w-[50%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Institution Information</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="ownership">
                    Ownership
                  </Label>
                  <Select
                    value={selectValue}
                    onValueChange={(value) =>
                      updateUniversityData("ownership", value)
                    }
                  >
                    <SelectTrigger id="ownership">
                      <SelectValue placeholder="Select ownership type" />
                    </SelectTrigger>
                    <SelectContent className="w-[200px]">
                      {ownershipOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {currentOwnership &&
                    !STANDARD_OWNERSHIP_OPTIONS.some(
                      (opt) => opt.value === currentOwnership
                    ) && (
                      <p className="text-xs text-amber-600">
                        ⚠️ Backend value "{currentOwnership}" - consider
                        standardizing
                      </p>
                    )}
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Institution"
                      sources={boundGetSources("academics.ownership")}
                    />
                  </div>
                </div>

                {/* Data Validation Note - Visible until end of September 2025 */}
                {new Date() < new Date("2025-10-01") && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                    <div className="flex items-start gap-2">
                      <div className="flex-shrink-0 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center mt-0.5">
                        <span className="text-white text-xs font-bold">!</span>
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-blue-800 mb-1">
                          Important: Rate Format Change
                        </h4>
                        <p className="text-xs text-blue-700 mb-2">
                          <strong>Admission Rate</strong> and{" "}
                          <strong>Graduation Rate</strong> fields now accept
                          percentage values (0-100) instead of decimals (0-1).
                        </p>
                        <ul className="text-xs text-blue-600 space-y-1">
                          <li>
                            • Enter <strong>85</strong> for 85% (not 0.85)
                          </li>
                          <li>
                            • Enter <strong>72.5</strong> for 72.5% (not 0.725)
                          </li>
                          <li>
                            • Database migration has converted existing decimal
                            values
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="admission-rate">
                    <span
                      className={
                        new Date() < new Date("2025-10-01")
                          ? "bg-yellow-100 px-2 py-1 rounded"
                          : ""
                      }
                    >
                      Admission Rate (%)
                    </span>
                  </Label>
                  <Input
                    id="admission-rate"
                    className={`text-xs h-8 ${new Date() < new Date("2025-10-01") ? "ring-2 ring-yellow-300 ring-opacity-50" : ""}`}
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={university.admission_rate?.toString() || ""}
                    onChange={(e) => {
                      const value =
                        e.target.value === ""
                          ? null
                          : Number.parseFloat(e.target.value);
                      updateUniversityData("admission_rate", value);
                      setAdmissionAndGraduationRatesErrors((prev) => ({
                        ...prev,
                        admission_rate: undefined,
                      }));
                    }}
                    placeholder="Enter admission rate"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {admissionAndGraduationRatesErrors.admission_rate || ""}
                    </span>
                    <SourcesPopover
                      field="Admission Rate"
                      sources={boundGetSources("academics.admission_rate")}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="graduation-rate">
                    <span
                      className={
                        new Date() < new Date("2025-10-01")
                          ? "bg-yellow-100 px-2 py-1 rounded"
                          : ""
                      }
                    >
                      Graduation Rate (%)
                    </span>
                  </Label>
                  <Input
                    id="graduation-rate"
                    className={`text-xs h-8 ${new Date() < new Date("2025-10-01") ? "ring-2 ring-yellow-300 ring-opacity-50" : ""}`}
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={university.graduation_rate?.toString() || ""}
                    onChange={(e) => {
                      const value =
                        e.target.value === ""
                          ? null
                          : Number.parseFloat(e.target.value);
                      updateUniversityData("graduation_rate", value);
                      setAdmissionAndGraduationRatesErrors((prev) => ({
                        ...prev,
                        graduation_rate: undefined,
                      }));
                    }}
                    placeholder="Enter graduation rate"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">
                      {admissionAndGraduationRatesErrors.graduation_rate || ""}
                    </span>
                    <SourcesPopover
                      field="Graduation Rate"
                      sources={boundGetSources("academics.graduation_rate")}
                    />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="w-[50%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Application Deadlines</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="early-action">
                    Early Action Deadline
                  </Label>
                  <DayMonthPicker
                    date={
                      parseDate(university.early_action_deadline) ?? undefined
                    }
                    onChange={handleDateChange("early_action_deadline")}
                  />
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Deadline"
                      sources={boundGetSources(
                        "academics.application_methods.deadline.early_action_deadline"
                      )}
                    />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="regular">
                    Regular Deadline
                  </Label>
                  <DayMonthPicker
                    date={parseDate(university.regular_deadline) ?? undefined}
                    onChange={handleDateChange("regular_deadline")}
                  />
                  <div className="flex justify-end">
                    <SourcesPopover
                      field="Deadline"
                      sources={boundGetSources(
                        "academics.application_methods.deadline.regular_deadline"
                      )}
                    />
                  </div>
                </div>

                {/* <div className="grid gap-2">
                  <Label htmlFor="transfer">Transfer Deadline</Label>
                  <DatePicker
                    selectedDate={parseDate(university.transfer_deadline)}
                    setDateFn={handleDateChange("transfer_deadline")}
                    startYear={new Date().getFullYear() - 1}
                    endYear={new Date().getFullYear() + 5}
                  />
                </div> */}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-start">
        <Button onClick={onSave} disabled={!hasChanges || isSaving}>
          {isSaving ? "Saving..." : "Save & Continue"}
        </Button>
      </div>
    </div>
    </>
  );
}
