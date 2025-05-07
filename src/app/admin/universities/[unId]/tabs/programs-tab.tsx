"use client";

import { useState, useEffect } from "react";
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
import { Pencil, Plus, Trash2 } from "lucide-react";
import type { University, Program, UniversityFieldSource } from "@/types/admin-universtiy";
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
import { universityService } from "@/lib/api/university-service";
import { useQueryClient } from "@tanstack/react-query";
import SourcesPopover from "@/components/admin/universities/sources-popover";
import { getSources } from "../university-form";
import { useRouter } from "next/navigation";

interface ProgramsTabProps {
  university: University;
  universitySourceData: UniversityFieldSource[]
  updateUniversityArrayData: <K extends keyof University>(
    section: K,
    value: any
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

// Define the structure for an empty program
interface EmptyProgram {
  title: string;
  designation: string;
  level: number;
  field: string;
  duration: string | null;
  credits: number | null;
  cost_per_credit: {
    in_state: number | null;
    out_of_state: number | null;
  };
}

// Default empty program generator
const getEmptyProgram = (): EmptyProgram => ({
  title: "",
  designation: "",
  level: 1,
  field: "",
  duration: null,
  credits: null,
  cost_per_credit: {
    in_state: null,
    out_of_state: null,
  },
});

export default function ProgramsTab({
  university,
  updateUniversityArrayData,
  universitySourceData,
  onSave,
  hasChanges,
  isSaving: parentIsSaving,
}: ProgramsTabProps) {
  const queryClient = useQueryClient();
  const router = useRouter();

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

  const boundGetSources = (field: string) => getSources(field, universitySourceData);

  // Sync local university with parent university when it changes
  useEffect(() => {
    if (!isSaving) {
      setLocalUniversity({ ...university });
      setLocalPrograms(
        Array.isArray(university.programs) ? [...university.programs] : []
      );
    }
  }, [university, isSaving]);

  // Show the add program form
  const handleShowAddForm = () => {
    setNewProgram(getEmptyProgram());
    setEditingProgramId(null);
    setShowAddForm(true);
  };

  // Load a program for editing
  const loadProgramForEdit = (program: Program) => {
    setNewProgram({
      title: program.title || "",
      designation: program.designation || "",
      level: program.level || 1,
      field: program.field || "",
      duration: program.duration,
      credits: program.credits,
      cost_per_credit: {
        in_state: program.cost_per_credit?.in_state || null,
        out_of_state: program.cost_per_credit?.out_of_state || null,
      },
    });
    setEditingProgramId(program.id);
    setShowAddForm(true);
  };

  // Handle program deletion
  const handleDeleteProgram = (program: Program) => {
    setProgramToDelete(program);
    setIsDeleteDialogOpen(true);
  };

  // Direct API save function
  const saveToAPI = async (
    updatedUniversity: University,
    shouldNavigate = false
  ) => {
    try {
      console.log("Directly saving to API:", updatedUniversity);
      const result = await universityService.updateUniversity(
        updatedUniversity.id,
        updatedUniversity
      );

      // Update the cache with the new data
      queryClient.setQueryData(["university", updatedUniversity.id], result);

      // Invalidate the universities list query
      queryClient.invalidateQueries({ queryKey: ["universities"] });

      // Only update parent state if we want to navigate
      if (shouldNavigate) {
        // This will trigger the parent's onSave which handles navigation
        updateUniversityArrayData("programs", updatedUniversity.programs);
        await onSave();
      } else {
        // Just update the parent state without navigation
        updateUniversityArrayData("programs", updatedUniversity.programs);
      }

      return true;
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

      // Update local state for immediate UI feedback
      setLocalPrograms(updatedPrograms);

      // Create a new university object with the updated programs
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      };

      // Update local university state
      setLocalUniversity(updatedUniversity);

      // Save directly to API without navigation
      const success = await saveToAPI(updatedUniversity, false);

      if (success) {
        toast.success(
          `Program "${programToDelete.title}" deleted successfully`
        );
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
    if (!newProgram.title || !newProgram.field) return;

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
              designation: newProgram.designation,
              level: newProgram.level,
              field: newProgram.field,
              duration: newProgram.duration,
              credits: newProgram.credits,
              cost_per_credit: {
                in_state: newProgram.cost_per_credit?.in_state ?? null,
                out_of_state:
                  newProgram.cost_per_credit?.out_of_state ?? null,
              },
            }
            : program
        );
      } else {
        // Add new program
        const programToAdd: Program = {
          id: null,
          title: newProgram.title,
          designation: newProgram.designation,
          level: newProgram.level,
          field: newProgram.field,
          duration: newProgram.duration,
          credits: newProgram.credits,
          cost_per_credit: {
            in_state: newProgram.cost_per_credit?.in_state ?? null,
            out_of_state: newProgram.cost_per_credit?.out_of_state ?? null,
          },
        };
        updatedPrograms = [...localPrograms, programToAdd];
      }

      // Update local state for immediate UI feedback
      setLocalPrograms(updatedPrograms);

      // Create a new university object with the updated programs
      const updatedUniversity = {
        ...localUniversity,
        programs: updatedPrograms,
      };

      // Update local university state
      setLocalUniversity(updatedUniversity);

      // Never navigate after adding or editing a program
      // Only the Save & Continue button should navigate
      const shouldNavigate = false;

      // Save directly to API without navigation
      const success = await saveToAPI(updatedUniversity, shouldNavigate);

      if (success) {
        const actionText = editingProgramId !== null ? "updated" : "added";
        toast.success(
          `Program "${newProgram.title}" ${actionText} successfully`
        );
        router.refresh();
        // Reset form state after successful save
        setNewProgram(getEmptyProgram());
        setEditingProgramId(null);
        setShowAddForm(false);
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

  // Handle input changes for program fields
  const handleInputChange = (field: keyof EmptyProgram, value: any) => {
    setNewProgram((prev) => ({ ...prev, [field]: value }));
    setIsFormDirty(true);
  };

  // Handle changes to cost per credit fields
  const handleCostChange = (
    field: keyof EmptyProgram["cost_per_credit"],
    value: string
  ) => {
    const numValue = value === "" ? null : Number(value);

    setNewProgram((prev) => ({
      ...prev,
      cost_per_credit: {
        ...prev.cost_per_credit,
        [field]: numValue,
      },
    }));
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
      const success = await saveToAPI(updatedUniversity, true);

      if (success) {
        toast.success("All programs saved successfully");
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
        <div className="flex w-full gap-5">
          {/* Left side – List of Programs */}
          <div className="w-[30%] space-y-4">
            <div className="flex w-full justify-between">
              <h3 className="text-center text-md font-semibold">Programs</h3>
              <Button
                size="icon"
                className="h-6 w-6"
                onClick={handleShowAddForm}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
            <ScrollArea className="h-96 w-full mt-2 rounded-md border pb-4">
              <div className="flex flex-col gap-2 p-2">
                {localPrograms.map((program) => (
                  <div
                    key={program.id}
                    className="flex justify-between items-center gap-2 p-1 rounded"
                  >
                    <Tooltip delayDuration={300}>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          className="flex-1 w-14 text-xs justify-start truncate"
                        >
                          <span className="truncate w-full text-left">
                            {program.title}
                          </span>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="text-xs">{program.title}</p>
                      </TooltipContent>
                    </Tooltip>
                    <div className="flex gap-1">
                      <Tooltip delayDuration={300}>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0"
                            onClick={() => loadProgramForEdit(program)}
                          >
                            <Pencil className="h-3 w-3" />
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
                            className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                            onClick={() => handleDeleteProgram(program)}
                          >
                            <Trash2 className="h-3 w-3" />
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
                  <div className="py-4 text-center text-sm text-muted-foreground">
                    No programs added yet. Click the + button to add one.
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right side – Add/Edit Form */}
          {showAddForm && (
            <Card className="w-[70%]">
              <CardContent className="pt-4 space-y-4">
                <h3 className="text-md font-medium">
                  {editingProgramId !== null
                    ? "Edit Program"
                    : "Add New Program"}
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
                        <SourcesPopover field="Program Title" sources={boundGetSources(`academics.programs.${editingProgramId}.title`)} />
                      </div>
                    )}
                  </div>

                  <div>
                    <InputGroup
                      label="Designation"
                      id="designation"
                      value={newProgram.designation}
                      onChange={(v) => handleInputChange("designation", v)}
                    />
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover field="Program Designation" sources={boundGetSources(`academics.programs.${editingProgramId}.designation`)} />
                      </div>
                    )}
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-xs" htmlFor="level">
                      Level
                    </Label>
                    <Select
                      value={String(newProgram.level)}
                      onValueChange={(v) =>
                        handleInputChange("level", Number(v))
                      }
                    >
                      <SelectTrigger className="text-xs h-8" id="level">
                        <SelectValue placeholder="Select program level" />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((level) => (
                          <SelectItem key={level} value={String(level)}>
                            {level}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover field="Program Level" sources={boundGetSources(`academics.programs.${editingProgramId}.level`)} />
                      </div>
                    )}
                  </div>

                  {/* <div>
                    <InputGroup
                      label="Field"
                      id="field"
                      value={newProgram.field}
                      onChange={(v) => handleInputChange("field", v)}
                    />
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover field="Program Field" sources={boundGetSources(`academics.programs.${editingProgramId}.field`)} />
                      </div>
                    )}
                  </div> */}

                  <div>
                    <InputGroup
                      label="Duration"
                      id="duration"
                      value={newProgram.duration || ""}
                      onChange={(v) => handleInputChange("duration", v || null)}
                    />
                    {editingProgramId !== null && (
                      <div className="flex justify-end">
                        <SourcesPopover field="Program Duration" sources={boundGetSources(`academics.programs.${editingProgramId}.duration`)} />
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2 mt-3">
                    <div className="flex justify-between gap-4 w-full">
                      <div className="flex-1">
                        <InputGroup
                          label="Credits"
                          id="credits"
                          type="number"
                          value={newProgram.credits?.toString() || ""}
                          onChange={(v) =>
                            handleInputChange("credits", v ? Number(v) : null)
                          }
                        />
                        {editingProgramId !== null && (
                          <div className="flex justify-end">
                            <SourcesPopover field="Program Credits" sources={boundGetSources(`academics.programs.${editingProgramId}.credits`)} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1">
                        <InputGroup
                          label="In-State Cost Per Credit"
                          id="cost-in-state"
                          type="number"
                          value={
                            newProgram.cost_per_credit?.in_state?.toString() || ""
                          }
                          onChange={(v) => handleCostChange("in_state", v)}
                        />
                        {editingProgramId !== null && (
                          <div className="flex justify-end">
                            <SourcesPopover field="Program Cost Per Credit" sources={boundGetSources(`academics.programs.${editingProgramId}.cost_per_credit.cost-in-state`)} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1">
                        <InputGroup
                          label="Out-of-State Cost Per Credit"
                          id="cost-out-of-state"
                          type="number"
                          value={
                            newProgram.cost_per_credit?.out_of_state?.toString() || ""
                          }
                          onChange={(v) => handleCostChange("out_of_state", v)}
                        />
                        {editingProgramId !== null && (
                          <div className="flex justify-end">
                            <SourcesPopover field="Program Cost Per Credit" sources={boundGetSources(`academics.programs.${editingProgramId}.cost_per_credit.out_of_state`)} />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-5">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setShowAddForm(false);
                      setEditingProgramId(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={addOrUpdateProgram}
                    disabled={
                      isSaving || !newProgram.title || !newProgram.field || !isFormDirty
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
        <div className="flex justify-end">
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
}: {
  label: string;
  id: string;
  value: string | number | null | undefined;
  onChange: (val: string) => void;
  type?: string;
}) {
  return (
    <div className="grid gap-2">
      <Label className="text-xs" htmlFor={id}>
        {label}
      </Label>
      <Input
        id={id}
        className="text-xs h-8"
        type={type}
        value={value?.toString() || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
    </div>
  );
}
