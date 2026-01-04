"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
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
import { Pencil, Plus, Trash2, Search, Check, AlertCircle, Sparkles, Info } from "lucide-react";
import type {
  University,
  Program,
  EmptyProgram,
} from "@/types/admin-universtiy";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "react-hot-toast";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Badge } from "@/components/ui/badge";
import { fillProgramDetails } from "@/lib/actions/admin/fill-program-details";
import { PricingOverride } from "@/types/admin-universtiy";
import { PricingType } from "@/types/pricing";
import { DynamicPricingSection } from "@/components/admin/universities/programs/DynamicPricingSection";
import { ProgramsPricingSummary } from "@/components/admin/universities/programs/ProgramsPricingSummary";
import {
  validateProgram,
  getProgramValidationSummary,
} from "@/lib/utils/program-validation";
import { updateUniversity } from "@/lib/actions/admin/universities";
import {
  validateCipCode,
  formatCipCodeInput,
  formatCipCode,
  hasCompleteCipFormat,
  getCipCodeErrorMessage,
} from "@/utils/cip-code";
import {
  getDefaultFlatFeePricing,
  getFlatFeePricingOverrides,
} from "@/lib/actions/admin/pricing";
import {
  LEVEL_DESIGNATION_MAPPING,
  DESIGNATION_LEVEL_MAPPING,
  LEVEL_API_MAPPING,
} from "@/constants/degree-types";
interface ProgramsTabProps {
  university: University;
  updateUniversityArrayData: <K extends keyof University>(
    section: K,
    value: any
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
  inStateCostPerCredit: number | null; // New prop
  outOfStateCostPerCredit: number | null; // New prop
  overridePricingData: PricingOverride[] | null; // New prop for override data
  onHelpClick?: () => void; // New prop for help callback
}

// Level mappings are now imported from shared constants

// EmptyProgram interface is now imported from types

// Default empty program generator
const getEmptyProgram = (): EmptyProgram => ({
  title: "",
  level: 1,
  designation: LEVEL_DESIGNATION_MAPPING[1], // Default to first designation
  duration: null,
  credits: null,
  cip_code: null, // Initialize CIP code as null
  pricing_type: PricingType.UNKNOWN,
  flat_fee_in_state: null,
  flat_fee_out_of_state: null,
  cost_per_credit: {
    in_state: 0,
    out_of_state: 0,
  },
});

// Helper function to convert API response to University type
const convertToUniversityType = (
  apiResponse: any,
  fallbackUniversity: University
): University => {
  return {
    ...fallbackUniversity, // Start with existing university structure
    ...apiResponse, // Override with API response data
    // Handle specific type conversions
    version: apiResponse.version || fallbackUniversity.version || "",
    programs: apiResponse.programs || fallbackUniversity.programs || [],
    // Add any other fields that might have type mismatches
    name: apiResponse.name || fallbackUniversity.name || "",
    // Ensure all required string fields have fallback values
  } as University;
};

export default function ProgramsTab({
  university,
  updateUniversityArrayData,
  onSave,
  hasChanges,
  isSaving: parentIsSaving,
  inStateCostPerCredit,
  outOfStateCostPerCredit,
  overridePricingData,
  onHelpClick,
}: ProgramsTabProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Keep a local copy of programs to ensure UI consistency
  const [localPrograms, setLocalPrograms] = useState<Program[]>(
    Array.isArray(university.programs) ? [...university.programs] : []
  );

  // Keep a local copy of the entire university object
  const [localUniversity, setLocalUniversity] = useState<University>({
    ...university,
  });

  const [newProgram, setNewProgram] = useState<EmptyProgram>(getEmptyProgram());
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [programToDelete, setProgramToDelete] = useState<Program | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cipCodeError, setCipCodeError] = useState<string | null>(null);
  const [cipCodeInput, setCipCodeInput] = useState<string>(""); // Store raw input string
  const [isFillingDetails, setIsFillingDetails] = useState(false);
  const [fillDetailsDialogOpen, setFillDetailsDialogOpen] = useState(false);

  // Fetch flat fee rules for validation using server actions
  const [defaultFlatFeeRule, setDefaultFlatFeeRule] = useState<any>(null);
  const [flatFeeOverrides, setFlatFeeOverrides] = useState<any>(null);

  useEffect(() => {
    if (university.id) {
      getDefaultFlatFeePricing(university.id).then(setDefaultFlatFeeRule);
      getFlatFeePricingOverrides(university.id).then(setFlatFeeOverrides);
    }
  }, [university.id]);

  // Handle success query parameters from server actions
  useEffect(() => {
    const refetchSuccess = searchParams.get("refetchSuccess");
    const validatedCount = searchParams.get("validatedCount");
    
    if (refetchSuccess === "true") {
      // Clean up the URL by removing the query params
      const newSearchParams = new URLSearchParams(searchParams.toString());
      newSearchParams.delete("refetchSuccess");
      newSearchParams.delete("validatedCount");
      newSearchParams.delete("refetchedCount");
      
      const newUrl = `${window.location.pathname}${newSearchParams.toString() ? `?${newSearchParams.toString()}` : ""}`;
      router.replace(newUrl);
      
      // Refresh the page data
      router.refresh();
    }
  }, [searchParams, router]);

  // Check if a program has all required fields based on its pricing type
  const isProgramComplete = (program: Program): boolean => {
    const validation = validateProgram(
      program,
      flatFeeOverrides?.results,
      !!defaultFlatFeeRule
    );
    return validation.isValid;
  };

  // Get validation details for a program
  const getProgramValidation = (program: Program) => {
    return validateProgram(
      program,
      flatFeeOverrides?.results,
      !!defaultFlatFeeRule
    );
  };

  // Get missing fields for incomplete programs (for backward compatibility)
  const getMissingFields = (program: Program): string[] => {
    const validation = getProgramValidation(program);
    return validation.missingFields;
  };

  // Filter programs based on search query
  const filteredPrograms = localPrograms.filter(
    (program) =>
      program.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      LEVEL_DESIGNATION_MAPPING[
        program.level as keyof typeof LEVEL_DESIGNATION_MAPPING
      ]
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase())
  );

  // Sync local university with parent university when it changes
  useEffect(() => {
    if (!isSaving) {
      setLocalUniversity({ ...university });
      setLocalPrograms(
        Array.isArray(university.programs) ? [...university.programs] : []
      );
    }
  }, [university, isSaving]);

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
    const designation =
      LEVEL_API_MAPPING[level as keyof typeof LEVEL_API_MAPPING];
    if (!designation) return null;

    const override = overridePricingData?.find(
      (item) => item.designation === designation
    );

    let costPerCredit: number | null = null;
    if (override) {
      costPerCredit =
        type === "in"
          ? override.cost_per_credit_in_state
          : override.cost_per_credit_out_of_state;
    } else {
      costPerCredit =
        type === "in" ? inStateCostPerCredit : outOfStateCostPerCredit;
    }

    return costPerCredit !== null ? costPerCredit * credits : null;
  };

  // Enhanced refresh function to ensure data is updated everywhere
  const refreshProgramsData = async (updatedPrograms?: Program[]) => {
    try {
      // If we have updated programs, use them immediately for instant UI update
      if (updatedPrograms) {
        setLocalPrograms([...updatedPrograms]);
        setLocalUniversity((prev) => ({
          ...prev,
          programs: [...updatedPrograms],
        }));

        // Also update parent state immediately
        updateUniversityArrayData("programs", updatedPrograms);
      }

      // Refresh the router to get latest data from server
      router.refresh();
    } catch (error) {
      console.error("Failed to refresh programs data:", error);
    }
  };

  // Show the add program form
  const handleShowAddForm = () => {
    setNewProgram(getEmptyProgram());
    setEditingProgramId(null);
    setShowAddForm(true);
    setIsFormDirty(false);
    setCipCodeError(null);
    setCipCodeInput("");
  };

  // Load a program for editing
  const loadProgramForEdit = (program: Program) => {
    setNewProgram({
      title: program.title || "",
      level: program.level || 1,
      duration: program.duration,
      credits: program.credits,
      cip_code: program.cip_code || null, // Ensure cip_code is handled
      designation:
        LEVEL_DESIGNATION_MAPPING[
          program.level as keyof typeof LEVEL_DESIGNATION_MAPPING
        ] || "Undergraduate Certificate or Diploma", // Default to first designation
      pricing_type: program.pricing_type || PricingType.UNKNOWN,
      flat_fee_in_state: program.flat_fee_in_state || null,
      flat_fee_out_of_state: program.flat_fee_out_of_state || null,
      cost_per_credit: {
        in_state: program.cost_per_credit?.in_state || 0,
        out_of_state: program.cost_per_credit?.out_of_state || 0,
      },
    });
    setEditingProgramId(program.id);
    setShowAddForm(true);
    setIsFormDirty(false);
    setCipCodeError(null);
    // Initialize input string from existing CIP code
    setCipCodeInput(program.cip_code?.toString() || "");
  };

  // Handle program deletion
  const handleDeleteProgram = (program: Program) => {
    setProgramToDelete(program);
    setIsDeleteDialogOpen(true);
  };

  // Direct API save function using server action
  const saveToAPI = async (
    updatedUniversity: University,
    shouldNavigate = false
  ) => {
    try {
      // Transform University to UniversityUpdatePayload
      const schoolSizeNum = updatedUniversity.school_size
        ? Number(updatedUniversity.school_size)
        : null;
      const payload = {
        ...updatedUniversity,
        school_size: isNaN(schoolSizeNum as number) ? null : schoolSizeNum,
        programs: updatedUniversity.programs.map((p) => ({
          ...p,
          id: p.id ?? undefined,
        })),
        athletics: updatedUniversity.athletics?.map((a) => ({
          id: a.id,
          title: a.title,
          gender: a.gender ?? null,
          division: a.division ?? null,
        })),
        extracurriculars: updatedUniversity.extracurriculars?.map((e) => ({
          id: e.id,
          title: e.title,
        })),
        public_tags: updatedUniversity.public_tags ?? undefined,
        internal_tags: updatedUniversity.internal_tags ?? undefined,
      };
      await updateUniversity(updatedUniversity.id, payload);

      // Refresh the router to get latest data
      router.refresh();

      // Only update parent state if we want to navigate
      if (shouldNavigate) {
        // This will trigger the parent's onSave which handles navigation
        updateUniversityArrayData("programs", updatedUniversity.programs);
        await onSave();
      } else {
        // Just update the parent state without navigation
        updateUniversityArrayData("programs", updatedUniversity.programs);
      }

      return updatedUniversity;
    } catch (error) {
      console.error("API save failed:", error);
      return false;
    }
  };

  // Confirm program deletion
  const confirmDeleteProgram = async () => {
    if (!programToDelete) return;

    setIsSaving(true);

    try {
      // Create a new array without the deleted program
      const updatedPrograms = localPrograms.filter(
        (program) => program.id !== programToDelete.id
      );

      // Save directly to API without navigation
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      };

      const result = await saveToAPI(updatedUniversity, false);

      if (result) {
        toast.success(
          `Program "${programToDelete.title}" deleted successfully`
        );

        // Immediately refresh programs data with the updated list
        await refreshProgramsData(result.programs || updatedPrograms);
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Delete failed:", error);
      toast.error("Failed to delete program");

      // Revert to original state if save fails
      setLocalPrograms(
        Array.isArray(university.programs) ? [...university.programs] : []
      );
      setLocalUniversity({ ...university });
    } finally {
      setIsSaving(false);
      setIsDeleteDialogOpen(false);
      setProgramToDelete(null);
    }
  };

  // Add or update a program
  const addOrUpdateProgram = async () => {
    if (!newProgram.title) return;

    // Validate CIP code before saving - use the input string for validation
    if (cipCodeInput && cipCodeInput.trim() !== "") {
      if (!validateCipCode(cipCodeInput)) {
        setCipCodeError(getCipCodeErrorMessage());
        return;
      }
      // Convert to number for storage
      const num = Number(cipCodeInput);
      if (!isNaN(num)) {
        handleInputChange("cip_code", num);
      }
    } else {
      handleInputChange("cip_code", null);
    }
    setCipCodeError(null);

    setIsSaving(true);

    try {
      let updatedPrograms: Program[];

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
                cip_code: newProgram.cip_code,
                pricing_type: newProgram.pricing_type,
                flat_fee_in_state: newProgram.flat_fee_in_state,
                flat_fee_out_of_state: newProgram.flat_fee_out_of_state,
              }
            : program
        );
      } else {
        // Add new program
        const programToAdd: Program = {
          id: null,
          title: newProgram.title,
          level: newProgram.level,
          duration: newProgram.duration,
          credits: newProgram.credits,
          cip_code: newProgram.cip_code || null, // Ensure cip_code is handled
          pricing_type: newProgram.pricing_type,
          flat_fee_in_state: newProgram.flat_fee_in_state,
          flat_fee_out_of_state: newProgram.flat_fee_out_of_state,
          cost_per_credit: {
            in_state: newProgram.cost_per_credit.in_state,
            out_of_state: newProgram.cost_per_credit.out_of_state,
          },
        };
        updatedPrograms = [...localPrograms, programToAdd];
      }

      // Create a new university object with the updated programs
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      };

      // Save directly to API without navigation
      const result = await saveToAPI(updatedUniversity, false);

      if (result) {
        const actionText = editingProgramId !== null ? "updated" : "added";
        toast.success(
          `Program "${newProgram.title}" ${actionText} successfully`
        );

        // Immediately refresh programs data with the updated list
        await refreshProgramsData(result.programs || updatedPrograms);

        // Reset form state after successful save
        setNewProgram(getEmptyProgram());
        setEditingProgramId(null);
        setShowAddForm(false);
        setIsFormDirty(false);
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Save failed:", error);
      toast.error("Failed to save program");

      // Revert to original state if save fails
      setLocalPrograms(
        Array.isArray(university.programs) ? [...university.programs] : []
      );
      setLocalUniversity({ ...university });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCipCodeChange = (v: string) => {
    const formatted = formatCipCodeInput(v);
    setCipCodeInput(formatted);

    if (formatted === "") {
      handleInputChange("cip_code", null);
      setCipCodeError(null);
    } else {
      const isValid = validateCipCode(formatted);
      if (isValid) {
        handleInputChange("cip_code", parseFloat(formatted));
        setCipCodeError(null);
      } else {
        // Only show error if format is complete but invalid
        if (hasCompleteCipFormat(formatted)) {
          setCipCodeError(getCipCodeErrorMessage());
        } else {
          setCipCodeError(null);
        }
      }
    }
  };

  // Handle input changes for program fields
  const handleInputChange = (field: keyof EmptyProgram, value: any) => {
    setNewProgram((prev) => ({ ...prev, [field]: value }));
    setIsFormDirty(true);
  };

  // Handle designation change and automatically update level
  const handleDesignationChange = (designation: string) => {
    const level = DESIGNATION_LEVEL_MAPPING[designation] || 1;
    setNewProgram((prev) => ({
      ...prev,
      designation,
      level,
    }));
    setIsFormDirty(true);
  };

  // Fill missing details for the currently editing program
  const handleFillDetails = async () => {
    if (!editingProgramId) return;
    
    setFillDetailsDialogOpen(false);
    setIsFillingDetails(true);
    
    const program = localPrograms.find(p => p.id === editingProgramId);
    if (!program) {
      toast.error("Program not found");
      setIsFillingDetails(false);
      return;
    }
    
    try {
      const result = await fillProgramDetails(
        editingProgramId,
        university.name,
        program.title,
        program.level
      );
      
      if (result.success) {
        if (result.updatedFields.length > 0) {
          // Clear loading state first
          setIsFillingDetails(false);
          
          // Show success message
          toast.success(
            `Updated ${result.updatedFields.length} field${result.updatedFields.length !== 1 ? 's' : ''}\n` +
            (result.estimatedFields.length > 0 
              ? `⚠️ ${result.estimatedFields.length} field${result.estimatedFields.length !== 1 ? 's' : ''} estimated` 
              : "All from official sources"),
            { duration: 5000 }
          );
          
          // Use window.location for full page reload to ensure data is refreshed
          window.location.href = `/admin/universities/${university.slug}?tab=programs&refetchSuccess=true`;
        } else {
          toast.success("All fields already complete!", { duration: 3000 });
          setIsFillingDetails(false);
        }
      } else {
        toast.error(result.error || "Failed to fill details");
        setIsFillingDetails(false);
      }
    } catch (error) {
      console.error("Fill details error:", error);
      toast.error("An unexpected error occurred");
      setIsFillingDetails(false);
    }
  };

  // Save all changes (used by the Save & Continue button)
  const handleSaveAll = async () => {
    setIsSaving(true);

    try {
      // Create a new university object with the current programs
      const updatedUniversity = {
        ...localUniversity,
        programs: localPrograms,
      };

      // Save directly to API with navigation
      // This is the only place where we want to navigate
      const result = await saveToAPI(updatedUniversity, true);

      if (result) {
        toast.success("All programs saved successfully");

        // Refresh programs data after saving all changes
        await refreshProgramsData(result.programs || localPrograms);
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Save failed:", error);
      toast.error("Failed to save programs");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        {/* Pricing Summary */}
        <ProgramsPricingSummary
          university={university}
          programs={localPrograms}
          inStateCostPerCredit={inStateCostPerCredit}
          outOfStateCostPerCredit={outOfStateCostPerCredit}
          overridePricingData={overridePricingData}
          onHelpClick={onHelpClick}
        />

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
                      key={`program-${index}-${program.id || "new"}-${program.title.slice(0, 10)}`}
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
                                {(() => {
                                  const validation =
                                    getProgramValidation(program);
                                  if (validation.isValid) {
                                    return (
                                      <Check className="h-3 w-3 text-green-600 shrink-0" />
                                    );
                                  } else if (validation.errors.length > 0) {
                                    // Red for errors (pricing config issues)
                                    return (
                                      <AlertCircle className="h-3 w-3 text-red-500 shrink-0" />
                                    );
                                  } else {
                                    // Amber for missing fields
                                    return (
                                      <AlertCircle className="h-3 w-3 text-amber-500 shrink-0" />
                                    );
                                  }
                                })()}
                                <span className="truncate text-left font-medium">
                                  {program.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <span className="text-[10px]">
                                  {LEVEL_DESIGNATION_MAPPING[
                                    program.level as keyof typeof LEVEL_DESIGNATION_MAPPING
                                  ] || "Unknown Level"}
                                </span>
                                {program.pricing_type && (
                                  <>
                                    <span className="text-[10px]">•</span>
                                    <span
                                      className={`text-[10px] font-medium ${
                                        program.pricing_type ===
                                        PricingType.FLAT_FEE
                                          ? "text-green-600"
                                          : program.pricing_type ===
                                              PricingType.CREDIT_BASED
                                            ? "text-blue-600"
                                            : "text-gray-500"
                                      }`}
                                    >
                                      {program.pricing_type ===
                                      PricingType.FLAT_FEE
                                        ? "Flat Fee"
                                        : program.pricing_type ===
                                            PricingType.CREDIT_BASED
                                          ? "Credit-Based"
                                          : "Unknown"}
                                    </span>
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
                                <div className="mt-1 space-y-0.5">
                                  {(() => {
                                    const validation =
                                      getProgramValidation(program);
                                    return (
                                      <>
                                        {validation.missingFields.length >
                                          0 && (
                                          <p className="text-amber-600">
                                            Missing:{" "}
                                            {validation.missingFields.join(
                                              ", "
                                            )}
                                          </p>
                                        )}
                                        {validation.errors.map((error, idx) => (
                                          <p key={idx} className="text-red-600">
                                            {error}
                                          </p>
                                        ))}
                                      </>
                                    );
                                  })()}
                                </div>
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
                    <p className="text-sm font-medium text-muted-foreground mb-1">
                      No programs yet
                    </p>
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
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <h3 className="text-md font-medium">
                      {editingProgramId !== null
                        ? "Edit Program"
                        : "Add New Program"}
                    </h3>
                    {editingProgramId !== null && (() => {
                      const program = localPrograms.find(p => p.id === editingProgramId);
                      return program?.is_estimated && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                          <Info className="h-3 w-3 mr-1" />
                          Contains Estimated Data
                        </Badge>
                      );
                    })()}
                  </div>
                  
                  {editingProgramId !== null && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setFillDetailsDialogOpen(true)}
                      disabled={isFillingDetails || isSaving}
                      className="h-7 text-xs gap-1.5 bg-white hover:bg-purple-50 border-purple-200 text-purple-700 hover:text-purple-800"
                    >
                      <Sparkles className={`h-3 w-3 ${isFillingDetails ? "animate-spin" : ""}`} />
                      {isFillingDetails ? "Filling..." : "Fill Missing Details"}
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <InputGroup
                      label="Program Title"
                      id="title"
                      value={newProgram.title}
                      onChange={(v) => handleInputChange("title", v)}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-xs" htmlFor="designation">
                      Designation
                    </Label>
                    <Select
                      value={newProgram.designation}
                      onValueChange={handleDesignationChange}
                    >
                      <SelectTrigger className="text-xs h-8" id="designation">
                        <SelectValue placeholder="Select program designation" />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(LEVEL_DESIGNATION_MAPPING).map(
                          (designation) => (
                            <SelectItem key={designation} value={designation}>
                              {designation}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2">
                    <div className="w-full">
                      <InputGroup
                        label="Duration"
                        id="duration"
                        value={newProgram.duration || ""}
                        onChange={(v) =>
                          handleInputChange("duration", v || null)
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <InputGroup
                      label="CIP Code"
                      id="cip_code"
                      type="text"
                      value={cipCodeInput}
                      error={cipCodeError}
                      onChange={handleCipCodeChange}
                    />
                  </div>

                  {/* Dynamic Pricing Section */}
                  <div className="col-span-2">
                    <DynamicPricingSection
                      program={newProgram}
                      onProgramChange={handleInputChange}
                      universityId={university.id}
                      inStateCostPerCredit={inStateCostPerCredit}
                      outOfStateCostPerCredit={outOfStateCostPerCredit}
                      overridePricingData={overridePricingData}
                      designation={newProgram.designation}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-5">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false);
                      setEditingProgramId(null);
                      setIsFormDirty(false);
                      setCipCodeError(null);
                      setCipCodeInput("");
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={addOrUpdateProgram}
                    disabled={
                      isSaving ||
                      !newProgram.title ||
                      !isFormDirty ||
                      !!cipCodeError
                    }
                  >
                    {isSaving
                      ? "Saving..."
                      : editingProgramId !== null
                        ? "Update Program"
                        : "Add Program"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Save button for the entire tab */}
        <div className="flex justify-start">
          <Button
            onClick={handleSaveAll}
            disabled={!hasChanges || isSaving || parentIsSaving}
          >
            {isSaving || parentIsSaving ? "Saving..." : "Save & Continue"}
          </Button>
        </div>

        {/* Delete Confirmation Dialog */}
        <AlertDialog
          open={isDeleteDialogOpen}
          onOpenChange={setIsDeleteDialogOpen}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the program "
                {programToDelete?.title}". This action cannot be undone.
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

        {/* Fill Details Confirmation Dialog */}
        <AlertDialog open={fillDetailsDialogOpen} onOpenChange={setFillDetailsDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Fill Missing Program Details?</AlertDialogTitle>
              <AlertDialogDescription className="space-y-2">
                <p>
                  AI will search for missing information about this program using official sources.
                </p>
                <p className="text-sm text-muted-foreground">
                  If official data isn't available, reasonable estimates will be made and marked accordingly.
                </p>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isFillingDetails}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleFillDetails}
                disabled={isFillingDetails}
              >
                {isFillingDetails ? "Filling..." : "Continue"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}

// Reusable input group component
function InputGroup({
  label,
  id,
  value,
  onChange,
  type = "text",
  required = false,
  error,
}: {
  label: string;
  id: string;
  value: string | number | null | undefined;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  error?: string | null;
}) {
  const isEmpty = !value || value.toString().trim() === "";
  const hasError = (required && isEmpty) || !!error;

  return (
    <div className="grid gap-2">
      <Label className="text-xs" htmlFor={id}>
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </Label>
      <Input
        id={id}
        className={`text-xs h-8 ${hasError ? "border-red-300 focus-visible:ring-red-500" : ""}`}
        type={type}
        value={value?.toString() || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      {!error && hasError && required && (
        <p className="text-xs text-red-500 mt-1">This field is required</p>
      )}
    </div>
  );
}
// Ensure the component is properly typed
