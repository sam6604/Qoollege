"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { University } from "@/types/admin-universtiy"

interface AcademicsTabProps {
  university: University
  updateUniversityData: (
    section: keyof University,
    value: string | number | null
  ) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
}

export default function AcademicsTab({
  university,
  updateUniversityData,
  onSave,
  hasChanges,
  isSaving,
}: AcademicsTabProps) {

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
                    value={university.common_app_url}
                    onChange={(e) => updateUniversityData("common_app_url", e.target.value)}
                    placeholder="Enter Common App URL"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="institution-url">Institution Application URL</Label>
                  <Input
                    id="institution-url"
                    className="text-xs h-8"
                    value={university.institution_url}
                    onChange={(e) => updateUniversityData("institution_url", e.target.value)}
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
                    value={university.tuition_in_state}
                    onChange={(e) => updateUniversityData("tuition_in_state", parseInt(e.target.value))}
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
                    value={university.tuition_out_of_state}
                    onChange={(e) => updateUniversityData("tuition_out_of_state", parseInt(e.target.value))}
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

                    value={mapOwnershipValue(university.ownership)}
                    onValueChange={(value) => updateUniversityData("ownership", value)}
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
                    value={university.admission_rate?.toString() || ""}
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseFloat(e.target.value)
                      updateUniversityData("admission_rate", value)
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
                    value={university.graduation_rate?.toString() || ""}
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseFloat(e.target.value)
                      updateUniversityData("graduation_rate", value)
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
                    type="text"
                    value={university.early_action_deadline || ""}
                    onChange={(e) => updateUniversityData("early_action_deadline", e.target.value || null)}
                    placeholder="Set early action deadline"
                  />
                </div>

                <div className="grid gap-2">
                  <Label className="text-xs" htmlFor="regular">Regular Deadline</Label>
                  <Input
                    id="regular"
                    className="text-xs h-8"
                    type="text"
                    value={university.regular_deadline || ""}
                    onChange={(e) => updateUniversityData("regular_deadline", e.target.value || null)}
                    placeholder="Set regular deadline"
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="transfer">Transfer Deadline</Label>
                  <Input
                    id="transfer"
                    type="text"
                    value={university.transfer_deadline || ""}
                    onChange={(e) => updateUniversityData("transfer_deadline", e.target.value || null)}
                    placeholder="Set transfer deadline"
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