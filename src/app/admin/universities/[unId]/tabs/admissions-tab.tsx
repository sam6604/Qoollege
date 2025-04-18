"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import type { College, TestScores } from "@/types/admin-universtiy"

interface AdmissionsTabProps {
  college: College
  updateCollege: <K extends keyof College>(
    section: K,
    field: keyof College[K],
    value: College[K][keyof College[K]]
  ) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
}

export default function AdmissionsTab({
  college,
  updateCollege,
  onSave,
  hasChanges,
  isSaving,
}: AdmissionsTabProps) {
  // Helper function to update test scores
  const updateTestScores = (
    testType: "SAT" | "ACT" | "CGPA" | "weighted_CGPA",
    field: keyof TestScores,
    value: number | null
  ) => {
    updateCollege("admissions", testType, {
      ...college.admissions[testType],
      [field]: value,
    })
  }

  // Helper function to parse input value to number or null
  const parseValue = (value: string): number | null => {
    return value === "" ? null : parseFloat(value)
  }

  return (
    <div className="space-y-6 w-full">
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium">Test Optional</h3>
              <Switch
                checked={college.admissions.optional}
                onCheckedChange={(checked) => {
                  updateCollege("admissions", "optional", checked)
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
                    value={college.admissions.SAT.min?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "min", parseValue(e.target.value))}
                    placeholder="Enter minimum SAT score"
                  />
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
                    value={college.admissions.SAT.max?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "max", parseValue(e.target.value))}
                    placeholder="Enter maximum SAT score"
                  />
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
                    value={college.admissions.SAT.avg?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "avg", parseValue(e.target.value))}
                    placeholder="Enter average SAT score"
                  />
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
                    value={college.admissions.SAT.perc25?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "perc25", parseValue(e.target.value))}
                    placeholder="Enter 25th percentile SAT score"
                  />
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
                    value={college.admissions.SAT.perc50?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "perc50", parseValue(e.target.value))}
                    placeholder="Enter 50th percentile SAT score"
                  />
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
                    value={college.admissions.SAT.perc75?.toString() || ""}
                    onChange={(e) => updateTestScores("SAT", "perc75", parseValue(e.target.value))}
                    placeholder="Enter 75th percentile SAT score"
                  />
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
                    value={college.admissions.ACT.min?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "min", parseValue(e.target.value))}
                    placeholder="Enter minimum ACT score"
                  />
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
                    value={college.admissions.ACT.max?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "max", parseValue(e.target.value))}
                    placeholder="Enter maximum ACT score"
                  />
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
                    value={college.admissions.ACT.avg?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "avg", parseValue(e.target.value))}
                    placeholder="Enter average ACT score"
                  />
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
                    value={college.admissions.ACT.perc25?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "perc25", parseValue(e.target.value))}
                    placeholder="Enter 25th percentile ACT score"
                  />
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
                    value={college.admissions.ACT.perc50?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "perc50", parseValue(e.target.value))}
                    placeholder="Enter 50th percentile ACT score"
                  />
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
                    value={college.admissions.ACT.perc75?.toString() || ""}
                    onChange={(e) => updateTestScores("ACT", "perc75", parseValue(e.target.value))}
                    placeholder="Enter 75th percentile ACT score"
                  />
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
            <h3 className="text-lg font-medium">GPA (Unweighted)</h3>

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
                  value={college.admissions.CGPA.min?.toString() || ""}
                  onChange={(e) => updateTestScores("CGPA", "min", parseValue(e.target.value))}
                  placeholder="Enter minimum GPA"
                />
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
                  value={college.admissions.CGPA.max?.toString() || ""}
                  onChange={(e) => updateTestScores("CGPA", "max", parseValue(e.target.value))}
                  placeholder="Enter maximum GPA"
                />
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
                  value={college.admissions.CGPA.avg?.toString() || ""}
                  onChange={(e) => updateTestScores("CGPA", "avg", parseValue(e.target.value))}
                  placeholder="Enter average GPA"
                />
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
                  value={college.admissions.weighted_CGPA.min?.toString() || ""}
                  onChange={(e) => updateTestScores("weighted_CGPA", "min", parseValue(e.target.value))}
                  placeholder="Enter minimum weighted GPA"
                />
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
                  value={college.admissions.weighted_CGPA.max?.toString() || ""}
                  onChange={(e) => updateTestScores("weighted_CGPA", "max", parseValue(e.target.value))}
                  placeholder="Enter maximum weighted GPA"
                />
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
                  value={college.admissions.weighted_CGPA.avg?.toString() || ""}
                  onChange={(e) => updateTestScores("weighted_CGPA", "avg", parseValue(e.target.value))}
                  placeholder="Enter average weighted GPA"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={onSave}
          disabled={!hasChanges || isSaving}
        >
          {isSaving ? "Saving..." : "Save & Continue"}
        </Button>
      </div>
    </div>
  )
}