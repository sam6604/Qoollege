"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { fetchWithAuth } from "@/lib/api"
import type { University } from "@/types/admin-universtiy"
import { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { useQueryClient } from "@tanstack/react-query"

interface OverrideRow {
  id: number
  degreeType: string
  inStateCost: number | null
  outOfStateCost: number | null
  isExisting?: boolean
}

interface DegreeCostOverrideRowProps {
  university: University
  row: OverrideRow
  onUpdate: (updates: Partial<OverrideRow>) => void
  onRemove: () => void
  selectedDegrees?: string[] // List of already selected degrees from other rows
}

export default function DegreeCostOverrideRow({
  row,
  onUpdate,
  onRemove,
  selectedDegrees = [],
  university,
}: DegreeCostOverrideRowProps) {
  // Degree types with display names and API enum values
  const degreeTypes = [
    {
      display: "Undergraduate Certificate or Diploma",
      apiValue: "UNDERGRADUATE_CERTIFICATE",
    },
    {
      display: "Associate's Degree",
      apiValue: "ASSOCIATES",
    },
    {
      display: "Bachelor's Degree",
      apiValue: "BACHELORS",
    },
    {
      display: "Post-baccalaureate Certificate",
      apiValue: "POST_BACCALAUREATE_CERTIFICATE",
    },
    {
      display: "Master's Degree",
      apiValue: "MASTERS",
    },
    {
      display: "Doctoral Degree",
      apiValue: "DOCTORAL",
    },
    {
      display: "First Professional Degree",
      apiValue: "FIRST_PROFESSIONAL",
    },
    {
      display: "Graduate/Professional Certificate",
      apiValue: "GRADUATE_PROFESSIONAL_CERTIFICATE",
    },
  ]

  const queryClient = useQueryClient()

  // Helper functions to convert between display and API values
  const getApiValue = (displayName: string) => {
    const degree = degreeTypes.find((d) => d.display === displayName)
    return degree?.apiValue || displayName
  }

  const getDisplayName = (apiValue: string) => {
    const degree = degreeTypes.find((d) => d.apiValue === apiValue)
    return degree?.display || apiValue
  }

  // Local state for editing
  const [isEditing, setIsEditing] = useState(!row.degreeType) // Start in edit mode if no degree selected
  const [localDegreeType, setLocalDegreeType] = useState(row.degreeType)
  const [localInStateCost, setLocalInStateCost] = useState<string>(row.inStateCost?.toString() || "")
  const [localOutOfStateCost, setLocalOutOfStateCost] = useState<string>(row.outOfStateCost?.toString() || "")
  const [errors, setErrors] = useState<{
    degreeType?: string
    inStateCost?: string
    outOfStateCost?: string
  }>({})
  const [isLoading, setIsLoading] = useState(false)

  // Update local state when row prop changes
  useEffect(() => {
    setLocalDegreeType(row.degreeType)
    setLocalInStateCost(row.inStateCost?.toString() || "")
    setLocalOutOfStateCost(row.outOfStateCost?.toString() || "")
  }, [row.degreeType, row.inStateCost, row.outOfStateCost])

  const validateForm = () => {
    const newErrors: typeof errors = {}

    if (!localDegreeType) {
      newErrors.degreeType = "Please select a degree type"
    }

    const inStateCostNum = Number.parseFloat(localInStateCost)
    if (!localInStateCost || isNaN(inStateCostNum) || inStateCostNum < 0) {
      newErrors.inStateCost = "Please enter a valid positive number"
    }

    const outOfStateCostNum = Number.parseFloat(localOutOfStateCost)
    if (!localOutOfStateCost || isNaN(outOfStateCostNum) || outOfStateCostNum < 0) {
      newErrors.outOfStateCost = "Please enter a valid positive number"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSave = async () => {
    if (!validateForm()) return

    setIsLoading(true)
    try {
      let endpoint
      let method
      let body

      if (row.isExisting) {
        endpoint = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/overrides/${getApiValue(localDegreeType)}?university_id=${university.id}`
        method = "PUT"
        body = {
          cost_per_credit_in_state: Number.parseFloat(localInStateCost),
          cost_per_credit_out_of_state: Number.parseFloat(localOutOfStateCost),
        }
      } else {
        endpoint = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/overrides`
        method = "POST"
        body = {
          university_id: university.id,
          designation: getApiValue(localDegreeType), // Convert display name to API enum value
          cost_per_credit_in_state: Number.parseFloat(localInStateCost),
          cost_per_credit_out_of_state: Number.parseFloat(localOutOfStateCost),
        }
      }

      const response = await fetchWithAuth(
        endpoint, {
        method,
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const errorBody = await response.json()
        console.error("API Error Response:", response.status, errorBody)
        toast.error(errorBody.detail ?? "Failed to save degree override")
        throw new Error("Failed to save degree override")
      }

      const data = await response.json()
      toast.success(`Degree override ${row.isExisting ? "updated" : "created"} successfully`)

      queryClient.invalidateQueries({ queryKey: ["overrideCPC"] })

      const updates: Partial<OverrideRow> = {
        degreeType: localDegreeType,
        inStateCost: Number.parseFloat(localInStateCost),
        outOfStateCost: Number.parseFloat(localOutOfStateCost),
        isExisting: true,
      }

      onUpdate(updates)
      setIsEditing(false)
      setErrors({})
    } catch (error) {
      console.error("Failed to save override:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!row.isExisting) {
      // For new rows, just remove from UI
      onRemove()
      return
    }

    setIsLoading(true)
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/pricing_rules/overrides/${getApiValue(row.degreeType)}?university_id=${university.id}`,
        {
          method: "DELETE",
        },
      )

      if (!response.ok) {
        const errorBody = await response.json()
        console.error("API Error Response:", response.status, errorBody)
        toast.error(errorBody.detail ?? "Failed to delete degree override")
        throw new Error("Failed to delete degree override")
      }

      toast.success("Degree override deleted successfully")
      queryClient.invalidateQueries({ queryKey: ["overrideCPC"] })
      onRemove()
    } catch (error) {
      console.error("Failed to delete override:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleCancel = () => {
    // Reset to original values
    setLocalDegreeType(row.degreeType)
    setLocalInStateCost(row.inStateCost?.toString() || "")
    setLocalOutOfStateCost(row.outOfStateCost?.toString() || "")
    setErrors({})

    // If this was a new row (no degree type), remove it
    if (!row.degreeType) {
      onRemove()
    } else {
      setIsEditing(false)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
    setErrors({})
  }

  // Filter out already selected degrees, but allow the current row's degree
  const availableDegrees = degreeTypes.filter(
    (degree) => !selectedDegrees.includes(degree.display) || degree.display === row.degreeType,
  )

  if (isEditing) {
    return (
      <div className="flex items-start gap-4 border border-gray-200 rounded-lg p-3 bg-gray-50">
        <div className="flex-1 space-y-1">
          <Select value={localDegreeType} onValueChange={setLocalDegreeType}>
            <SelectTrigger className={`w-full ${errors.degreeType ? "border-red-500" : ""}`}>
              <SelectValue placeholder="Select degree type" />
            </SelectTrigger>
            <SelectContent>
              {availableDegrees.map((degree) => (
                <SelectItem key={degree.apiValue} value={degree.display}>
                  {degree.display}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.degreeType && <p className="text-xs text-red-500">{errors.degreeType}</p>}
        </div>

        <div className="flex-1 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="In-state cost"
            value={localInStateCost}
            onChange={(e) => setLocalInStateCost(e.target.value)}
            className={errors.inStateCost ? "border-red-500" : ""}
          />
          {errors.inStateCost && <p className="text-xs text-red-500">{errors.inStateCost}</p>}
        </div>

        <div className="flex-1 space-y-1">
          <Input
            type="number"
            min="0"
            step="0.01"
            placeholder="Out-of-state cost"
            value={localOutOfStateCost}
            onChange={(e) => setLocalOutOfStateCost(e.target.value)}
            className={errors.outOfStateCost ? "border-red-500" : ""}
          />
          {errors.outOfStateCost && <p className="text-xs text-red-500">{errors.outOfStateCost}</p>}
        </div>

        <div className="flex gap-2 shrink-0">
          <Button onClick={handleSave} disabled={isLoading} size="sm" title="Save">
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Saving...
              </>
            ) : (
              <>
                Save
              </>
            )}
          </Button>
          <Button variant="ghost" onClick={handleCancel} disabled={isLoading} size="sm" title="Cancel">
            Close
          </Button>
        </div>
      </div>
    )
  }

  // Display mode
  return (
    <div className="flex items-center gap-4 border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
      <div className="flex-1">
        <span className="text-sm font-medium">{row.degreeType}</span>
      </div>

      <div className="flex-1">
        <span className="text-sm">${row.inStateCost?.toFixed(2) || "0.00"}</span>
      </div>

      <div className="flex-1">
        <span className="text-sm">${row.outOfStateCost?.toFixed(2) || "0.00"}</span>
      </div>

      <div className="flex gap-2 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleEdit}
          disabled={isLoading}
          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
          title="Edit"
        >
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={isLoading}
          title="Delete"
        >
          Delete
        </Button>
      </div>
    </div>
  )
}
