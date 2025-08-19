"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pencil, Plus, Trash2, Search, Check, AlertCircle } from "lucide-react"
import type { University, Program, UniversityFieldSource } from "@/types/admin-universtiy"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { toast } from "react-hot-toast"
import { universityService } from "@/lib/api/university-service"
import { useQueryClient } from "@tanstack/react-query"
import SourcesPopover from "@/components/admin/universities/sources-popover"
import { getSources } from "../university-form"
import { useRouter } from "next/navigation"
import { CurrencyInput } from "@/components/ui/currency-input"
import { PricingOverride } from "@/types/admin-universtiy"
interface ProgramsTabProps {
  university: University
  universitySourceData: UniversityFieldSource[]
  updateUniversityArrayData: <K extends keyof University>(section: K, value: any) => void
  onSave: () => Promise<void>
  hasChanges: boolean
  isSaving: boolean
  inStateCostPerCredit: number | null; // New prop
  outOfStateCostPerCredit: number | null; // New prop
  overridePricingData: PricingOverride[] | null; // New prop for override data
}

// Level to designation mapping
const LEVEL_DESIGNATION_MAPPING = {
  1: "Undergraduate Certificate or Diploma",
  2: "Associate's Degree",
  3: "Bachelor's Degree",
  4: "Post-baccalaureate Certificate",
  5: "Master's Degree",
  6: "Doctoral Degree",
  7: "First Professional Degree",
  8: "Graduate/Professional Certificate",
} as const

const LEVEL_CPC_API_MAPPING = {
  1: "UNDERGRADUATE_CERTIFICATE",
  2: "ASSOCIATES",
  3: "BACHELORS",
  4: "POST_BACCALAUREATE_CERTIFICATE",
  5: "MASTERS",
  6: "DOCTORAL",
  7: "FIRST_PROFESSIONAL",
  8: "GRADUATE_PROFESSIONAL_CERTIFICATE",
}

// Reverse mapping for designation to level
const DESIGNATION_LEVEL_MAPPING = Object.entries(LEVEL_DESIGNATION_MAPPING).reduce(
  (acc, [level, designation]) => {
    acc[designation] = Number(level)
    return acc
  },
  {} as Record<string, number>,
)

// Define the structure for an empty program
interface EmptyProgram {
  title: string
  level: number
  duration: string | null
  designation: string // Added designation field
  credits: number | null
  cip_code: number | null // Optional field for CIP code
  cost_per_credit: {
    in_state: number;
    out_of_state: number;
  };
}

// Default empty program generator
const getEmptyProgram = (): EmptyProgram => ({
  title: "",
  level: 1,
  designation: LEVEL_DESIGNATION_MAPPING[1], // Default to first designation
  duration: null,
  credits: null,
  cip_code: null, // Initialize CIP code as null
  cost_per_credit: {
    in_state: 0,
    out_of_state: 0,
  },
})

// Helper function to convert API response to University type
const convertToUniversityType = (apiResponse: any, fallbackUniversity: University): University => {
  return {
    ...fallbackUniversity, // Start with existing university structure
    ...apiResponse, // Override with API response data
    // Handle specific type conversions
    version: apiResponse.version || fallbackUniversity.version || "",
    programs: apiResponse.programs || fallbackUniversity.programs || [],
    // Add any other fields that might have type mismatches
    name: apiResponse.name || fallbackUniversity.name || "",
    // Ensure all required string fields have fallback values
  } as University
}

export default function ProgramsTab({
  university,
  updateUniversityArrayData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving: parentIsSaving,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  overridePricingData
}: ProgramsTabProps) {
  const queryClient = useQueryClient()
  const router = useRouter()

  // Keep a local copy of programs to ensure UI consistency
  const [localPrograms, setLocalPrograms] = useState<Program[]>(
    Array.isArray(university.programs) ? [...university.programs] : [],
  )

  // Keep a local copy of the entire university object
  const [localUniversity, setLocalUniversity] = useState<University>({
    ...university,
  })

  const [newProgram, setNewProgram] = useState<EmptyProgram>(getEmptyProgram())
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [programToDelete, setProgramToDelete] = useState<Program | null>(null)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isFormDirty, setIsFormDirty] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")

  const boundGetSources = (field: string) => getSources(field, universitySourceData)

  // Check if a program has all required fields
  const isProgramComplete = (program: Program): boolean => {
    return !!(
      program.title && 
      program.title.trim() !== "" &&
      program.credits !== null && 
      program.credits !== undefined &&
      program.level !== null && 
      program.level !== undefined &&
      program.cip_code !== null && 
      program.cip_code !== undefined
    )
  }

  // Get missing fields for incomplete programs
  const getMissingFields = (program: Program): string[] => {
    const missing: string[] = []
    if (!program.title || program.title.trim() === "") missing.push("Title")
    if (program.credits === null || program.credits === undefined) missing.push("Credits")
    if (program.level === null || program.level === undefined) missing.push("Level")
    if (program.cip_code === null || program.cip_code === undefined) missing.push("CIP Code")
    return missing
  }

  // Filter programs based on search query
  const filteredPrograms = localPrograms.filter(program =>
    program.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    LEVEL_DESIGNATION_MAPPING[program.level as keyof typeof LEVEL_DESIGNATION_MAPPING]?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Sync local university with parent university when it changes
  useEffect(() => {
    if (!isSaving) {
      setLocalUniversity({ ...university })
      setLocalPrograms(Array.isArray(university.programs) ? [...university.programs] : [])
    }
  }, [university, isSaving])


  // Function to calculate tuition based on designation
  const calculateTuition = (
    level: number,
    credits: number | null,
    overridePricingData: PricingOverride[] | null,
    inStateCostPerCredit: number | null,
    outOfStateCostPerCredit: number | null,
    type: "in" | "out"
  ) => {
    if (credits === null) return null;
    const designation = LEVEL_CPC_API_MAPPING[level as keyof typeof LEVEL_CPC_API_MAPPING];
    if (!designation) return null;

    const override = overridePricingData?.find((item) => item.designation === designation);

    let costPerCredit: number | null = null;
    if (override) {
      costPerCredit = type === "in" ? override.cost_per_credit_in_state : override.cost_per_credit_out_of_state;
    } else {
      costPerCredit = type === "in" ? inStateCostPerCredit : outOfStateCostPerCredit;
    }

    return costPerCredit !== null ? costPerCredit * credits : null;
  };

  // Enhanced refresh function to ensure data is updated everywhere
  const refreshProgramsData = async (updatedPrograms?: Program[]) => {
    try {
      // If we have updated programs, use them immediately for instant UI update
      if (updatedPrograms) {
        setLocalPrograms([...updatedPrograms])
        setLocalUniversity((prev) => ({ ...prev, programs: [...updatedPrograms] }))

        // Also update parent state immediately
        updateUniversityArrayData("programs", updatedPrograms)
      }

      // Invalidate all related queries to ensure fresh data from server
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["universities"] }),
        queryClient.invalidateQueries({ queryKey: ["university", university.id] }),
      ])

      // Refresh the router to get latest data from server
      router.refresh()

      // Fetch fresh data from server and update cache
      setTimeout(async () => {
        try {
          const freshUniversity = await universityService.getUniversity(university.id)
          if (freshUniversity && freshUniversity.programs) {
            // Update React Query cache
            queryClient.setQueryData(["university", university.id], freshUniversity)

            // Convert API response to proper University type
            const typedFreshUniversity = convertToUniversityType(freshUniversity, localUniversity)

            // Update local state with server data
            setLocalPrograms([...typedFreshUniversity.programs])
            setLocalUniversity(typedFreshUniversity)

            // Update parent state with fresh data
            updateUniversityArrayData("programs", typedFreshUniversity.programs)
          }
        } catch (error) {
          console.error("Failed to fetch fresh university data:", error)
        }
      }, 200)
    } catch (error) {
      console.error("Failed to refresh programs data:", error)
    }
  }

  // Show the add program form
  const handleShowAddForm = () => {
    setNewProgram(getEmptyProgram())
    setEditingProgramId(null)
    setShowAddForm(true)
    setIsFormDirty(false)
  }

  // Load a program for editing
  const loadProgramForEdit = (program: Program) => {
    setNewProgram({
      title: program.title || "",
      level: program.level || 1,
      duration: program.duration,
      credits: program.credits,
      cip_code: program.cip_code || null, // Ensure cip_code is handled
      designation: LEVEL_DESIGNATION_MAPPING[program.level as keyof typeof LEVEL_DESIGNATION_MAPPING] || "Undergraduate Certificate or Diploma", // Default to first designation
      cost_per_credit: {
        in_state: program.cost_per_credit?.in_state || 0,
        out_of_state: program.cost_per_credit?.out_of_state || 0,
      },
    })
    setEditingProgramId(program.id)
    setShowAddForm(true)
    setIsFormDirty(false)
  }

  // Handle program deletion
  const handleDeleteProgram = (program: Program) => {
    setProgramToDelete(program)
    setIsDeleteDialogOpen(true)
  }

  // Direct API save function
  const saveToAPI = async (updatedUniversity: University, shouldNavigate = false) => {
    try {
      const result = await universityService.updateUniversity(updatedUniversity.id, updatedUniversity)

      // Convert API response to proper University type
      const typedResult = convertToUniversityType(result, updatedUniversity)

      // Update the cache with the new data
      queryClient.setQueryData(["university", updatedUniversity.id], typedResult)

      // Invalidate the universities list query
      queryClient.invalidateQueries({ queryKey: ["universities"] })

      // Only update parent state if we want to navigate
      if (shouldNavigate) {
        // This will trigger the parent's onSave which handles navigation
        updateUniversityArrayData("programs", typedResult.programs)
        await onSave()
      } else {
        // Just update the parent state without navigation
        updateUniversityArrayData("programs", typedResult.programs)
      }

      return typedResult
    } catch (error) {
      console.error("API save failed:", error)
      return false
    }
  }

  // Confirm program deletion
  const confirmDeleteProgram = async () => {
    if (!programToDelete) return

    setIsSaving(true)

    try {
      // Create a new array without the deleted program
      const updatedPrograms = localPrograms.filter((program) => program.id !== programToDelete.id)

      // Save directly to API without navigation
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      }

      const result = await saveToAPI(updatedUniversity, false)

      if (result) {
        toast.success(`Program "${programToDelete.title}" deleted successfully`)

        // Immediately refresh programs data with the updated list
        await refreshProgramsData(result.programs || updatedPrograms)
      } else {
        throw new Error("Failed to save changes")
      }
    } catch (error) {
      console.error("Delete failed:", error)
      toast.error("Failed to delete program")

      // Revert to original state if save fails
      setLocalPrograms(Array.isArray(university.programs) ? [...university.programs] : [])
      setLocalUniversity({ ...university })
    } finally {
      setIsSaving(false)
      setIsDeleteDialogOpen(false)
      setProgramToDelete(null)
    }
  }

  // Add or update a program
  const addOrUpdateProgram = async () => {
    if (!newProgram.title) return

    setIsSaving(true)

    try {
      let updatedPrograms: Program[]

      if (editingProgramId !== null) {
        // Update existing program
        updatedPrograms = localPrograms.map((program) =>
          program.id === editingProgramId
            ? {
              ...program,
              title: newProgram.title,
              level: newProgram.level,
              duration: newProgram.duration,
              credits: newProgram.credits,
              cip_code: newProgram.cip_code
            }
            : program,
        )
      } else {
        // Add new program
        const programToAdd: Program = {
          id: null,
          title: newProgram.title,
          level: newProgram.level,
          duration: newProgram.duration,
          credits: newProgram.credits,
          cip_code: newProgram.cip_code || null, // Ensure cip_code is handled
          cost_per_credit: {
            in_state: newProgram.cost_per_credit.in_state,
            out_of_state: newProgram.cost_per_credit.out_of_state,
          }
        }
        updatedPrograms = [...localPrograms, programToAdd]
      }

      // Create a new university object with the updated programs
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      }

      // Save directly to API without navigation
      const result = await saveToAPI(updatedUniversity, false)

      if (result) {
        const actionText = editingProgramId !== null ? "updated" : "added"
        toast.success(`Program "${newProgram.title}" ${actionText} successfully`)

        // Immediately refresh programs data with the updated list
        await refreshProgramsData(result.programs || updatedPrograms)

        // Reset form state after successful save
        setNewProgram(getEmptyProgram())
        setEditingProgramId(null)
        setShowAddForm(false)
        setIsFormDirty(false)
      } else {
        throw new Error("Failed to save changes")
      }
    } catch (error) {
      console.error("Save failed:", error)
      toast.error("Failed to save program")

      // Revert to original state if save fails
      setLocalPrograms(Array.isArray(university.programs) ? [...university.programs] : [])
      setLocalUniversity({ ...university })
    } finally {
      setIsSaving(false)
    }
  }

  // Handle input changes for program fields
  const handleInputChange = (field: keyof EmptyProgram, value: any) => {
    setNewProgram((prev) => ({ ...prev, [field]: value }))
    setIsFormDirty(true)
  }

  // Handle designation change and automatically update level
  const handleDesignationChange = (designation: string) => {
    const level = DESIGNATION_LEVEL_MAPPING[designation] || 1
    setNewProgram((prev) => ({
      ...prev,
      designation,
      level,
    }))
    setIsFormDirty(true)
  }

  // Save all changes (used by the Save & Continue button)
  const handleSaveAll = async () => {
    setIsSaving(true)

    try {
      // Create a new university object with the current programs
      const updatedUniversity = {
        ...localUniversity,
        programs: localPrograms,
      }

      // Save directly to API with navigation
      // This is the only place where we want to navigate
      const result = await saveToAPI(updatedUniversity, true)

      if (result) {
        toast.success("All programs saved successfully")

        // Refresh programs data after saving all changes
        await refreshProgramsData(result.programs || localPrograms)
      } else {
        throw new Error("Failed to save changes")
      }
    } catch (error) {
      console.error("Save failed:", error)
      toast.error("Failed to save programs")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <div className="flex w-full gap-5">
          {/* Left side – List of Programs */}
          <div className="w-[30%] space-y-4">
            <div className="space-y-3">
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-3 w-3 text-muted-foreground" />
                <Input
                  placeholder="Search programs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-7 h-8 text-xs"
                />
              </div>
            </div>
            <ScrollArea className="h-96 w-full mt-2 rounded-md border pb-4">
              <div className="flex flex-col gap-2 p-2">
                {filteredPrograms
                  .sort((a, b) => a.title.localeCompare(b.title))
                  .map((program, index) => (
                    <div
                      key={`${program.id || "new"}-${index}`}
                      className="flex justify-between items-center gap-2 p-1 rounded"
                    >
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button 
                            variant="ghost" 
                            className="flex-1 w-14 text-xs justify-start truncate hover:bg-muted/50 cursor-pointer transition-colors"
                            onClick={() => loadProgramForEdit(program)}
                          >
                            <div className="flex flex-col items-start gap-0.5 w-full">
                              <div className="flex items-center gap-1 w-full">
                                {isProgramComplete(program) ? (
                                  <Check className="h-3 w-3 text-green-600 shrink-0" />
                                ) : (
                                  <AlertCircle className="h-3 w-3 text-amber-500 shrink-0" />
                                )}
                                <span className="truncate text-left font-medium">{program.title}</span>
                              </div>
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <span className="text-[10px]">
                                  {LEVEL_DESIGNATION_MAPPING[program.level as keyof typeof LEVEL_DESIGNATION_MAPPING] || "Unknown Level"}
                                </span>
                                {program.credits && (
                                  <>
                                    <span className="text-[10px]">•</span>
                                    <span className="text-[10px]">{program.credits} credits</span>
                                  </>
                                )}
                                {program.duration && (
                                  <>
                                    <span className="text-[10px]">•</span>
                                    <span className="text-[10px]">{program.duration}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <div className="text-xs">
                            {isProgramComplete(program) ? (
                              <p>✓ Complete - {program.title}</p>
                            ) : (
                              <div>
                                <p className="font-medium">{program.title}</p>
                                <p className="text-amber-600 mt-1">
                                  Missing: {getMissingFields(program).join(", ")}
                                </p>
                              </div>
                            )}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                      <div className="flex gap-1">
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0 hover:bg-blue-100 hover:text-blue-600 transition-colors"
                              onClick={() => loadProgramForEdit(program)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">Edit program</p>
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 shrink-0 text-destructive hover:bg-red-100 hover:text-red-600 transition-colors"
                              onClick={() => handleDeleteProgram(program)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="text-xs">Delete program</p>
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  ))}
                {localPrograms.length === 0 && (
                  <div className="py-8 text-center">
                    <div className="mb-2">
                      <Plus className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                    </div>
                    <p className="text-sm font-medium text-muted-foreground mb-1">No programs yet</p>
                    <p className="text-xs text-muted-foreground/70">
                      Start by adding your first academic program
                    </p>
                  </div>
                )}
                {localPrograms.length > 0 && filteredPrograms.length === 0 && (
                  <div className="py-4 text-center text-sm text-muted-foreground">
                    No programs match your search.
                  </div>
                )}
              </div>
            </ScrollArea>
            
            {/* Add Program Button - Moved to bottom */}
            <div className="flex justify-center">
              <Button 
                onClick={handleShowAddForm}
                className="w-full h-8 text-xs"
                variant="outline"
              >
                <Plus className="h-3 w-3 mr-1" />
                Add New Program
              </Button>
            </div>
          </div>

          {/* Right side – Add/Edit Form */}
          {showAddForm && (
            <Card className="w-[70%]">
              <CardContent className="pt-4 space-y-4">
                <h3 className="text-md font-medium">
                  {editingProgramId !== null ? "Edit Program" : "Add New Program"}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <InputGroup
                      label="Program Title"
                      id="title"
                      value={newProgram.title}
                      onChange={(v) => handleInputChange("title", v)}
                    />
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover
                          field="Program Title"
                          sources={boundGetSources(`academics.programs.${editingProgramId}.title`)}
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-xs" htmlFor="designation">
                      Designation
                    </Label>
                    <Select value={newProgram.designation} onValueChange={handleDesignationChange}>
                      <SelectTrigger className="text-xs h-8" id="designation">
                        <SelectValue placeholder="Select program designation" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(LEVEL_DESIGNATION_MAPPING).map((designation) => (
                          <SelectItem key={designation} value={designation}>
                            {designation}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover
                          field="Program Designation"
                          sources={boundGetSources(`academics.programs.${editingProgramId}.designation`)}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <div className="w-[50%]">
                      <InputGroup
                        label="Duration"
                        id="duration"
                        value={newProgram.duration || ""}
                        onChange={(v) => handleInputChange("duration", v || null)}
                      />
                      {editingProgramId !== null && (
                        <div className="flex justify-end">
                          <SourcesPopover
                            field="Program Duration"
                            sources={boundGetSources(`academics.programs.${editingProgramId}.duration`)}
                          />
                        </div>
                      )}
                    </div>

                    <div className="w-[50%]">
                      <InputGroup
                        label="Credits"
                        id="credits"
                        type="number"
                        value={newProgram.credits?.toString() || ""}
                        onChange={(v) => handleInputChange("credits", v ? Number(v) : null)}
                      />
                      {editingProgramId !== null && (
                        <div className="flex justify-end">
                          <SourcesPopover
                            field="Program Credits"
                            sources={boundGetSources(`academics.programs.${editingProgramId}.credits`)}
                          />
                        </div>
                      )}
                    </div>

                  </div>
                  <div>
                    <InputGroup
                      label="CIP Code"
                      id="cip_code"
                      type="number"
                      value={newProgram.cip_code}
                      onChange={(v) => handleInputChange("cip_code", v === "" ? null : Number(v))}
                    />
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover
                          field="Program CIP Code"
                          sources={boundGetSources(`academics.programs.${editingProgramId}.cip_code`)}
                        />
                      </div>
                    )}
                  </div>


                  <div>
                    <div className="grid gap-2">
                      <Label className="text-xs" htmlFor="inStateTuition">
                        In-State Tuition
                      </Label>
                      <CurrencyInput
                        id="inStateTuition"
                        value={calculateTuition(
                          newProgram.level,
                          newProgram.credits,
                          overridePricingData,
                          inStateCostPerCredit,
                          outOfStateCostPerCredit,
                          "in"
                        )}
                        disabled
                        placeholder="Missing data"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="grid gap-2">
                      <Label className="text-xs" htmlFor="outStateTuition">
                        Out-of-State Tuition
                      </Label>
                      <CurrencyInput
                        id="outStateTuition"
                        value={calculateTuition(
                          newProgram.level,
                          newProgram.credits,
                          overridePricingData,
                          inStateCostPerCredit,
                          outOfStateCostPerCredit,
                          "out"
                        )}
                        disabled
                        placeholder="Missing data"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-5">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false)
                      setEditingProgramId(null)
                      setIsFormDirty(false)
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={addOrUpdateProgram}
                    disabled={
                      isSaving ||
                      !newProgram.title ||
                      !isFormDirty
                    }
                  >
                    {isSaving ? "Saving..." : editingProgramId !== null ? "Update Program" : "Add Program"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Save button for the entire tab */}
        <div className="flex justify-end">
          <Button onClick={handleSaveAll} disabled={!hasChanges || isSaving || parentIsSaving}>
            {isSaving || parentIsSaving ? "Saving..." : "Save & Continue"}
          </Button>
        </div>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the program "{programToDelete?.title}". This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDeleteProgram}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isSaving}
              >
                {isSaving ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  )
}

// Reusable input group component
function InputGroup({
  label,
  id,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string
  id: string
  value: string | number | null | undefined
  onChange: (val: string) => void
  type?: string
  required?: boolean
}) {
  const isEmpty = !value || value.toString().trim() === ""
  const hasError = required && isEmpty
  
  return (
    <div className="grid gap-2">
      <Label className="text-xs" htmlFor={id}>
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>
      <Input
        id={id}
        className={`text-xs h-8 ${hasError ? 'border-red-300 focus-visible:ring-red-500' : ''}`}
        type={type}
        value={value?.toString() || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
      {hasError && (
        <p className="text-xs text-red-500 mt-1">This field is required</p>
      )}
    </div>
  )
}
// Ensure the component is properly typed