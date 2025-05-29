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
import { DatePicker } from "@/components/ui/date-picker";
import type { University, UniversityFieldSource } from "@/types/admin-universtiy";
import { parseISO, format } from "date-fns";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import SourcesPopover from "@/components/admin/universities/sources-popover";
import { getSources } from "../university-form";

interface AcademicsTabProps {
  university: University;
  universitySourceData: UniversityFieldSource[],
  updateUniversityData: (
    section: keyof University,
    value: string | number | null
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

export default function AcademicsTab({
  university,
  updateUniversityData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving,
}: AcademicsTabProps) {
  const router = useRouter()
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

  // Helper function to format Date objects to ISO strings
  const formatDate = (date: Date): string => {
    return format(date, "yyyy-MM-dd");
  };

  // Handle date changes
  const handleDateChange = (field: keyof University) => (date: Date) => {
    updateUniversityData(field, formatDate(date));
  };

  const boundGetSources = (field: string) => getSources(field, universitySourceData);

  return (
    <div className="space-y-6 w-full">
      <div className="flex w-full gap-5">
        <Card className="w-[80%]">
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

                    {university.common_app_url && university.common_app_url !== "null" ? (
                      <a
                        href={ensureUrlProtocol(university.common_app_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button type="button" className="h-8">Open <ExternalLink /></Button>
                      </a>
                    ) : (
                      <Button
                        type="button"
                        className="h-8"
                        disabled
                      >
                        Open <ExternalLink />
                      </Button>

                    )}
                  </div>
                  <div className="flex justify-end">
                    <SourcesPopover field="Common App URL" sources={boundGetSources("academics.application_methods.common_app_url")} />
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
                    {
                      university.institution_url && university.institution_url !== "null" ? (
                        <a
                          href={ensureUrlProtocol(university.institution_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Button type="button" className="h-8">Open <ExternalLink /></Button>
                        </a>
                      ) : (
                        <Button type="button" disabled className="h-8">Open <ExternalLink /></Button>
                      )
                    }
                  </div>
                  <div className="flex justify-end">
                    <SourcesPopover field="Institution URL" sources={boundGetSources("academics.application_methods.ins_url")} />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="w-[20%]">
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
        </Card>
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
                    value={university.ownership || ""}
                    onValueChange={(value) =>
                      updateUniversityData("ownership", value)
                    }
                  >
                    <SelectTrigger id="ownership">
                      <SelectValue placeholder="Select ownership type" />
                    </SelectTrigger>
                    <SelectContent className="w-[180px]">
                      <SelectItem value="public">Public</SelectItem>
                      <SelectItem value="private">Private</SelectItem>
                      <SelectItem value="proprietary">Proprietary</SelectItem>
                      <SelectItem value="private-non-profit">
                        Private Non-Profit
                      </SelectItem>
                      <SelectItem value="for-profit">For-Profit</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex justify-end">
                    <SourcesPopover field="Institution" sources={boundGetSources("academics.ownership")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="admission-rate">
                    Admission Rate (%)
                  </Label>
                  <Input
                    id="admission-rate"
                    className="text-xs h-8"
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
                    }}
                    placeholder="Enter admission rate"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Admission Rate" sources={boundGetSources("academics.admission_rate")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="graduation-rate">
                    Graduation Rate (%)
                  </Label>
                  <Input
                    id="graduation-rate"
                    className="text-xs h-8"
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
                    }}
                    placeholder="Enter graduation rate"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Graduation Rate" sources={boundGetSources("academics.graduation_rate")} />
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="flex-1 grid gap-2">
                    <Label className="text-xs" htmlFor="in-state-cost-per-credit">
                      In-State Cost Per Credit ($)
                    </Label>
                    <Input
                      id="in-state-cost-per-credit"
                      className="text-xs h-8"
                      type="number"
                      min="0"
                      step="1"
                      value={university.cost_per_credit_in_state?.toString() || ""}
                      onChange={(e) => {
                        const value = e.target.value === "" ? null : Number.parseFloat(e.target.value)
                        updateUniversityData("cost_per_credit_in_state", value)
                      }}
                      placeholder="Enter in-state cost per credit"
                    />
                    <div className="flex justify-end">
                      <SourcesPopover
                        field="Cost Per Credit"
                        sources={boundGetSources("academics.cost_per_credit_in_state")}
                      />
                    </div>
                  </div>

                  <div className="flex-1 grid gap-2">
                    <Label className="text-xs" htmlFor="out-of-state-cost-per-credit">
                      Out-of-State Cost Per Credit ($)
                    </Label>
                    <Input
                      id="out-of-state-cost-per-credit"
                      className="text-xs h-8"
                      type="number"
                      min="0"
                      step="1"
                      value={university.cost_per_credit_out_of_state?.toString() || ""}
                      onChange={(e) => {
                        const value = e.target.value === "" ? null : Number.parseFloat(e.target.value)
                        updateUniversityData("cost_per_credit_out_of_state", value)
                      }}
                      placeholder="Enter out-of-state cost per credit"
                    />
                    <div className="flex justify-end">
                      <SourcesPopover
                        field="Cost Per Credit"
                        sources={boundGetSources("academics.cost_per_credit_out_of_state")}
                      />
                    </div>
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
                  <DatePicker
                    selectedDate={parseDate(university.early_action_deadline)}
                    setDateFn={handleDateChange("early_action_deadline")}
                    startYear={new Date().getFullYear() - 1}
                    endYear={new Date().getFullYear() + 5}
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Deadline" sources={boundGetSources("academics.application_methods.deadline.early_action_deadline")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="regular">
                    Regular Deadline
                  </Label>
                  <DatePicker
                    selectedDate={parseDate(university.regular_deadline)}
                    setDateFn={handleDateChange("regular_deadline")}
                    startYear={new Date().getFullYear() - 1}
                    endYear={new Date().getFullYear() + 5}
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Deadline" sources={boundGetSources("academics.application_methods.deadline.regular_deadline")} />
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

      <div className="flex justify-end">
        <Button onClick={onSave} disabled={!hasChanges || isSaving}>
          {isSaving ? "Saving..." : "Save & Continue"}
        </Button>
      </div>
    </div>
  );
}




const ensureUrlProtocol = (url: string) => {
  // Check if the URL already has a protocol
  if (url.match(/^https?:\/\//i)) {
    return url;
  }

  // Add https:// by default
  return `https://${url}`;
}