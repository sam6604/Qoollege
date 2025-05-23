"use client"

import SourcesPopover from "@/components/admin/universities/sources-popover"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { TestScores, University, UniversityFieldSource } from "@/types/admin-universtiy"
import { getSources } from "../university-form"
import { useState, useEffect } from "react"
import { satScoresSchema, actScoresSchema } from "@/types/admin-universtiy"

interface AdmissionsTabProps {
  university: University
  universitySourceData: UniversityFieldSource[]
  updateUniversityData: (
    section: keyof University,
    value: string | number | null
  ) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
}

export default function AdmissionsTab({
  university,
  updateUniversityData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving,
}: AdmissionsTabProps) {
  const [satErrors, setSatErrors] = useState<Record<string, string>>({});
  const [actErrors, setActErrors] = useState<Record<string, string>>({});

  // Helper function to update test scores
  const updateTestScores = (
    field: keyof University,
    value: number | null
  ) => {
    updateUniversityData(field, value)
  }

  // Helper function to parse input value to number or null
  const parseValue = (value: string): number | null => {
    return value === "" ? null : parseFloat(value)
  }

  const boundGetSources = (field: string) => getSources(field, universitySourceData);

  // Validate SAT scores
  useEffect(() => {
    const result = satScoresSchema.safeParse({
      min: university.sat_min,
      max: university.sat_max,
      avg: university.sat_avg,
      perc25: university.sat_perc25,
      perc50: university.sat_perc50,
      perc75: university.sat_perc75,
    });
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach(issue => {
        const key = issue.path[0] as string;
        errs[key] = issue.message;
      });
      setSatErrors(errs);
    } else {
      setSatErrors({});
    }
  }, [
    university.sat_min,
    university.sat_max,
    university.sat_avg,
    university.sat_perc25,
    university.sat_perc50,
    university.sat_perc75,
  ]);

  // Validate ACT scores
  useEffect(() => {
    const result = actScoresSchema.safeParse({
      min: university.act_min,
      max: university.act_max,
      avg: university.act_avg,
      perc25: university.act_perc25,
      perc50: university.act_perc50,
      perc75: university.act_perc75,
    });
    if (!result.success) {
      const errs: Record<string, string> = {};
      result.error.issues.forEach(issue => {
        const key = issue.path[0] as string;
        errs[key] = issue.message;
      });
      setActErrors(errs);
    } else {
      setActErrors({});
    }
  }, [
    university.act_min,
    university.act_max,
    university.act_avg,
    university.act_perc25,
    university.act_perc50,
    university.act_perc75,
  ]);

  const capSATValue = (value: string): number | null => {
    if (value === "") return null;
    const num = parseInt(value, 10);
    if (isNaN(num)) return null;
    return Math.min(num, 1600);
  };

  return (
    <div className="space-y-6 w-full">
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium">Test Optional</h3>
              <Switch
                checked={university.sat_optional}
                onCheckedChange={(checked) => {
                  updateUniversityData("sat_optional", checked ? 1 : 0)
                }}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Toggle if standardized tests are optional for admission
            </p>
          </div>
        </CardContent>
      </Card>
      <div className="flex w-full gap-5">
        <Card className="w-[50%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">SAT Scores</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-min">Minimum</Label>
                  <Input
                    id="sat-min"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_min?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_min", capSATValue(e.target.value))}
                    placeholder="Enter minimum SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.min || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-max">Maximum</Label>
                  <Input
                    id="sat-max"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_max?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_max", capSATValue(e.target.value))}
                    placeholder="Enter maximum SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.max || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-avg">Average</Label>
                  <Input
                    id="sat-avg"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_avg?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_avg", capSATValue(e.target.value))}
                    placeholder="Enter average SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.avg || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-25">25th Percentile</Label>
                  <Input
                    id="sat-25"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_perc25?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_perc25", capSATValue(e.target.value))}
                    placeholder="Enter 25th percentile SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.perc25 || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-50">50th Percentile</Label>
                  <Input
                    id="sat-50"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_perc50?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_perc50", capSATValue(e.target.value))}
                    placeholder="Enter 50th percentile SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.perc50 || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="sat-75">75th Percentile</Label>
                  <Input
                    id="sat-75"
                    className="text-xs h-8"
                    type="number"
                    min="400"
                    max="1600"
                    step="10"
                    value={university.sat_perc75?.toString() || ""}
                    onChange={(e) => updateTestScores("sat_perc75", capSATValue(e.target.value))}
                    placeholder="Enter 75th percentile SAT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{satErrors.perc75 || ""}</span>
                    <div>
                      <SourcesPopover field="SAT Scorers" sources={boundGetSources("academics.admissions.sat_scores")} />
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
              <h3 className="text-md font-medium">ACT Scores</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-min">Minimum</Label>
                  <Input
                    id="act-min"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_min?.toString() || ""}
                    onChange={(e) => updateTestScores("act_min", parseValue(e.target.value))}
                    placeholder="Enter minimum ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.min || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-max">Maximum</Label>
                  <Input
                    id="act-max"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_max?.toString() || ""}
                    onChange={(e) => updateTestScores("act_max", parseValue(e.target.value))}
                    placeholder="Enter maximum ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.max || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-avg">Average</Label>
                  <Input
                    id="act-avg"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_avg?.toString() || ""}
                    onChange={(e) => updateTestScores("act_avg", parseValue(e.target.value))}
                    placeholder="Enter average ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.avg || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-25">25th Percentile</Label>
                  <Input
                    id="act-25"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_perc25?.toString() || ""}
                    onChange={(e) => updateTestScores("act_perc25", parseValue(e.target.value))}
                    placeholder="Enter 25th percentile ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.perc25 || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-50">50th Percentile</Label>
                  <Input
                    id="act-50"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_perc50?.toString() || ""}
                    onChange={(e) => updateTestScores("act_perc50", parseValue(e.target.value))}
                    placeholder="Enter 50th percentile ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.perc50 || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="act-75">75th Percentile</Label>
                  <Input
                    id="act-75"
                    className="text-xs h-8"
                    type="number"
                    min="1"
                    max="36"
                    step="1"
                    value={university.act_perc75?.toString() || ""}
                    onChange={(e) => updateTestScores("act_perc75", parseValue(e.target.value))}
                    placeholder="Enter 75th percentile ACT score"
                  />
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-red-500">{actErrors.perc75 || ""}</span>
                    <div>
                      <SourcesPopover field="ACT Scorers" sources={boundGetSources("academics.admissions.act_scores")} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>


      <div className="flex w-full gap-5">

        <Card className="w-[50%]">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <h3 className="text-lg font-medium">CGPA</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="gpa-min">Minimum</Label>
                  <Input
                    id="gpa-min"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="4.0"
                    step="0.1"
                    value={university.cgpa_min?.toString() || ""}
                    onChange={(e) => updateTestScores("cgpa_min", parseValue(e.target.value))}
                    placeholder="Enter minimum GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="CGPA Scorers" sources={boundGetSources("academics.admissions.cgpa_scores")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="gpa-max">Maximum</Label>
                  <Input
                    id="gpa-max"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="4.0"
                    step="0.1"
                    value={university.cgpa_max?.toString() || ""}
                    onChange={(e) => updateTestScores("cgpa_max", parseValue(e.target.value))}
                    placeholder="Enter maximum GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="CGPA Scorers" sources={boundGetSources("academics.admissions.cgpa_scores")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="gpa-avg">Average</Label>
                  <Input
                    id="gpa-avg"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="4.0"
                    step="0.1"
                    value={university.cgpa_avg?.toString() || ""}
                    onChange={(e) => updateTestScores("cgpa_avg", parseValue(e.target.value))}
                    placeholder="Enter average GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="CGPA Scorers" sources={boundGetSources("academics.admissions.cgpa_scores")} />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="w-[50%]">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <h3 className="text-lg font-medium">GPA (Weighted)</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="wgpa-min">Minimum</Label>
                  <Input
                    id="wgpa-min"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="5.0"
                    step="0.1"
                    value={university.weighted_CGPA_min?.toString() || ""}
                    onChange={(e) => updateTestScores("weighted_CGPA_min", parseValue(e.target.value))}
                    placeholder="Enter minimum weighted GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Weighted CGPA Scorers" sources={boundGetSources("academics.admissions.weighted_cgpa_scores")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="wgpa-max">Maximum</Label>
                  <Input
                    id="wgpa-max"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="5.0"
                    step="0.1"
                    value={university.weighted_CGPA_max?.toString() || ""}
                    onChange={(e) => updateTestScores("weighted_CGPA_max", parseValue(e.target.value))}
                    placeholder="Enter maximum weighted GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Weighted CGPA Scorers" sources={boundGetSources("academics.admissions.weighted_cgpa_scores")} />
                  </div>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="wgpa-avg">Average</Label>
                  <Input
                    id="wgpa-avg"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="5.0"
                    step="0.1"
                    value={university.weighted_CGPA_avg?.toString() || ""}
                    onChange={(e) => updateTestScores("weighted_CGPA_avg", parseValue(e.target.value))}
                    placeholder="Enter average weighted GPA"
                  />
                  <div className="flex justify-end">
                    <SourcesPopover field="Weighted CGPA Scorers" sources={boundGetSources("academics.admissions.weighted_cgpa_scores")} />
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={onSave}
          disabled={
            !hasChanges ||
            isSaving ||
            Object.values(satErrors).some(Boolean) ||
            Object.values(actErrors).some(Boolean)
          }
        >
          {isSaving ? "Saving..." : "Save & Continue"}
        </Button>
      </div>
    </div >
  )
}