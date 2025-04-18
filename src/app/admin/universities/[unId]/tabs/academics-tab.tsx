"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { College } from "@/types/admin-universtiy"

interface AcademicsTabProps {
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

export default function AcademicsTab({
  college,
  updateCollege,
  onSave,
  hasChanges,
  isSaving,
}: AcademicsTabProps) {
  // Helper function to update nested academic properties
  const updateAcademicField = (field: keyof College["academics"], value: any) => {
    updateCollege("academics", field, value)
  }

  // Helper function to update tuition
  const updateTuition = (field: keyof College["academics"]["tuition"], value: number) => {
    updateCollege("academics", "tuition", {
      ...college.academics.tuition,
      [field]: value,
    })
  }

  // Helper function to update application methods
  const updateApplicationMethod = (field: keyof College["academics"]["application_methods"], value: string) => {
    updateCollege("academics", "application_methods", {
      ...college.academics.application_methods,
      [field]: value,
    })
  }

  // Helper function to update deadlines
  const updateDeadline = (field: keyof College["academics"]["deadline"], value: string | null) => {
    updateCollege("academics", "deadline", {
      ...college.academics.deadline,
      [field]: value,
    })
  }

  // Add a mapper function
  const mapOwnershipValue = (ownership: string | undefined) => {
    switch (ownership?.toLowerCase()) {
      case "private nonprofit":
        return "private-non-profit"
      case "proprietary":
        return "proprietary"
      case "private":
        return "private"
      case "public":
        return "public"
      case "for profit":
      case "for-profit":
        return "for-profit"
      default:
        return ""
    }
  }


  return (
    <div className="space-y-6 w-full">
      <div className="flex w-full gap-5">
        <Card className="w-[80%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Application Methods</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="common-app">Common App URL</Label>
                  <Input
                    id="common-app"
                    className="text-xs h-8"
                    value={college.academics.application_methods.common_app_url}
                    onChange={(e) => updateApplicationMethod("common_app_url", e.target.value)}
                    placeholder="Enter Common App URL"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="institution-url">Institution Application URL</Label>
                  <Input
                    id="institution-url"
                    className="text-xs h-8"
                    value={college.academics.application_methods.institution_url}
                    onChange={(e) => updateApplicationMethod("institution_url", e.target.value)}
                    placeholder="Enter institution application URL"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="w[20%]">
          <CardContent className="pt-4">
            <div className="space-y-3">
              <h3 className="text-md font-medium">Tuition</h3>

              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="in-state-tuition">In-State Tuition ($)</Label>
                  <Input
                    id="in-state-tuition"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    step="100"
                    value={college.academics.tuition.in_state}
                    onChange={(e) => updateTuition("in_state", parseInt(e.target.value))}
                    placeholder="Enter in-state tuition"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="out-of-state-tuition">Out-of-State Tuition ($)</Label>
                  <Input
                    id="out-of-state-tuition"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    step="100"
                    value={college.academics.tuition.out_of_state}
                    onChange={(e) => updateTuition("out_of_state", parseInt(e.target.value))}
                    placeholder="Enter out-of-state tuition"
                  />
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
                  <Label className="text-xs" htmlFor="ownership">Ownership</Label>
                  <Select

                    value={mapOwnershipValue(college.academics.ownership)}
                    onValueChange={(value) => updateAcademicField("ownership", value)}
                  >
                    <SelectTrigger id="ownership">
                      <SelectValue placeholder="Select ownership type" />
                    </SelectTrigger>
                    <SelectContent className="w-[180px]">
                      <SelectItem value="public">Public</SelectItem>
                      <SelectItem value="private">Private</SelectItem>
                      <SelectItem value="propreitary">Proprietary</SelectItem>
                      <SelectItem value="private-non-profit">Private Non-Profit</SelectItem>
                      <SelectItem value="for-profit">For-Profit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="admission-rate">Admission Rate (%)</Label>
                  <Input
                    id="admission-rate"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={college.academics.admission_rate?.toString() || ""}
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseFloat(e.target.value)
                      updateAcademicField("admission_rate", value)
                    }}
                    placeholder="Enter admission rate"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="graduation-rate">Graduation Rate (%)</Label>
                  <Input
                    id="graduation-rate"
                    className="text-xs h-8"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={college.academics.graduation_rate?.toString() || ""}
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseFloat(e.target.value)
                      updateAcademicField("graduation_rate", value)
                    }}
                    placeholder="Enter graduation rate"
                  />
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
                  <Label className="text-xs" htmlFor="early-action">Early Action Deadline</Label>
                  <Input
                    id="early-action"
                    className="text-xs h-8"
                    type="date"
                    value={college.academics.deadline.early_action || ""}
                    onChange={(e) => updateDeadline("early_action", e.target.value || null)}
                    placeholder="Select early action deadline"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="regular">Regular Deadline</Label>
                  <Input
                    id="regular"
                    className="text-xs h-8"
                    type="date"
                    value={college.academics.deadline.regular || ""}
                    onChange={(e) => updateDeadline("regular", e.target.value || null)}
                    placeholder="Select regular deadline"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="transfer">Transfer Deadline</Label>
                  <Input
                    id="transfer"
                    type="date"
                    value={college.academics.deadline.transfer || ""}
                    onChange={(e) => updateDeadline("transfer", e.target.value || null)}
                    placeholder="Select transfer deadline"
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