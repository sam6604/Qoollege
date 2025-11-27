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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pencil, Plus, Trash2, Search } from "lucide-react";
import type {
  University,
  Athletic,
  Extracurricular,
  UniversityFieldSource,
} from "@/types/admin-universtiy";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import SourcesPopover from "@/components/admin/universities/sources-popover";
import { RefreshCw } from "lucide-react";
import { refetchUniversityAthletics } from "@/lib/actions/admin/athletics";
import { refetchUniversityExtracurriculars } from "@/lib/actions/admin/extracurriculars";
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
import { getSources } from "../university-form";
import AthleticsTab from "@/app/(dashboard)/preferences/tabs/athletics-tab";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { updateUniversity } from "@/lib/actions/admin/universities";

interface CampusLifeTabProps {
  university: University;
  universitySourceData: UniversityFieldSource[];
  updateUniversityArrayData: <K extends keyof University>(
    section: K,
    value: any
  ) => void;
  onSave: () => Promise<void>;
  hasChanges: boolean;
  isSaving: boolean;
}

const getEmptyAthletic = (): Partial<Athletic> => ({
  title: "",
  gender: "Male",
  division: "",
});

const getEmptyExtraCurricular = (): Partial<Extracurricular> => ({
  title: "",
});

// Group athletics by gender, excluding non-meaningful values
const groupAthletics = (athletics: Athletic[]) => {
  const groups: { [key: string]: Athletic[] } = {};
  const ungrouped: Athletic[] = [];

  athletics.forEach((athletic) => {
    const gender = athletic.gender?.toLowerCase();

    // Check if gender is meaningful (not null, empty, "no", "null", etc.)
    if (
      !gender ||
      gender === "null" ||
      gender === "no" ||
      gender === "none" ||
      gender === "" ||
      gender === "n/a"
    ) {
      ungrouped.push(athletic);
    } else {
      if (!groups[athletic.gender]) {
        groups[athletic.gender] = [];
      }
      groups[athletic.gender].push(athletic);
    }
  });

  return { groups, ungrouped };
};

export default function CampusLifeTab({
  university,
  universitySourceData,
  updateUniversityArrayData,
  onSave,
  hasChanges,
  isSaving: parentIsSaving,
}: CampusLifeTabProps) {
  const router = useRouter();

  // Local state for UI
  const [activeSubTab, setActiveSubTab] = useState("athletics");
  const [localAthletics, setLocalAthletics] = useState<Athletic[]>(
    Array.isArray(university.athletics) ? [...university.athletics] : []
  );
  console.log("this is campus tab: ", university.athletics);
  const [localExtracurriculars, setLocalExtracurriculars] = useState<
    Extracurricular[]
  >(
    Array.isArray(university.extracurriculars)
      ? [...university.extracurriculars]
      : []
  );

  const boundGetSources = (field: string) =>
    getSources(field, universitySourceData);

  // Local copy of the entire university object
  const [localUniversity, setLocalUniversity] = useState<University>({
    ...university,
  });

  // Form state
  const [newAthletic, setNewAthletic] =
    useState<Partial<Athletic>>(getEmptyAthletic());
  const [newExtracurricular, setNewExtracurricular] = useState<
    Partial<Extracurricular>
  >(getEmptyExtraCurricular());
  const [editingAthleticId, setEditingAthleticId] = useState<string | null>(
    null
  );
  const [editingExtracurricularId, setEditingExtracurricularId] = useState<
    string | null
  >(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Delete confirmation state
  const [itemToDelete, setItemToDelete] = useState<
    Athletic | Extracurricular | null
  >(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteType, setDeleteType] = useState<"athletic" | "extracurricular">(
    "athletic"
  );
  const [athleticsSearchQuery, setAthleticsSearchQuery] = useState("");
  const [extracurricularsSearchQuery, setExtracurricularsSearchQuery] =
    useState("");
  const [isRefetchingAthletics, setIsRefetchingAthletics] = useState(false);
  const [isRefetchingExtracurriculars, setIsRefetchingExtracurriculars] = useState(false);
  const [showAthleticsRefetchDialog, setShowAthleticsRefetchDialog] = useState(false);
  const [showExtracurricularsRefetchDialog, setShowExtracurricularsRefetchDialog] = useState(false);

  // Filter athletics based on search query
  const filteredAthletics = localAthletics.filter(
    (athletic) =>
      athletic.title
        .toLowerCase()
        .includes(athleticsSearchQuery.toLowerCase()) ||
      athletic.gender
        ?.toLowerCase()
        .includes(athleticsSearchQuery.toLowerCase()) ||
      athletic.division
        ?.toLowerCase()
        .includes(athleticsSearchQuery.toLowerCase())
  );

  // Filter extracurriculars based on search query
  const filteredExtracurriculars = localExtracurriculars.filter(
    (extracurricular) =>
      extracurricular.title
        .toLowerCase()
        .includes(extracurricularsSearchQuery.toLowerCase())
  );

  // Sync local state with university when it changes
  useEffect(() => {
    if (!isSaving) {
      setLocalUniversity({ ...university });
      setLocalAthletics(
        Array.isArray(university.athletics) ? [...university.athletics] : []
      );
      setLocalExtracurriculars(
        Array.isArray(university.extracurriculars)
          ? [...university.extracurriculars]
          : []
      );
    }
  }, [university, isSaving]);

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
        updateUniversityArrayData("athletics", updatedUniversity.athletics);
        updateUniversityArrayData(
          "extracurriculars",
          updatedUniversity.extracurriculars
        );
        await onSave();
      } else {
        // Just update the parent state without navigation
        updateUniversityArrayData("athletics", updatedUniversity.athletics);
        updateUniversityArrayData(
          "extracurriculars",
          updatedUniversity.extracurriculars
        );
      }

      return true;
    } catch (error) {
      console.error("API save failed:", error);
      return false;
    }
  };

  // Show the add athletic form
  const handleShowAddSport = () => {
    setShowAddForm(true);
    setNewAthletic(getEmptyAthletic());
    setEditingAthleticId(null);
  };

  // Show the add extracurricular form
  const handleShowAddExtraCurricular = () => {
    setShowAddForm(true);
    setNewExtracurricular(getEmptyExtraCurricular());
    setEditingExtracurricularId(null);
  };

  // Load athletic for editing
  const loadSportForEdit = (sport: Athletic) => {
    setNewAthletic({
      title: sport.title || "",
      gender: sport.gender || "Male",
      division: sport.division || "",
    });
    setEditingAthleticId(sport.id);
    setShowAddForm(true);
  };

  // Load extracurricular for editing
  const loadCurricularForEdit = (curricular: Extracurricular) => {
    setNewExtracurricular({
      title: curricular.title || "",
    });
    setEditingExtracurricularId(curricular.id);
    setShowAddForm(true);
  };

  // Handle athletic deletion
  const handleDeleteAthletic = (athletic: Athletic) => {
    setItemToDelete(athletic);
    setDeleteType("athletic");
    setIsDeleteDialogOpen(true);
  };

  // Handle extracurricular deletion
  const handleDeleteExtracurricular = (extracurricular: Extracurricular) => {
    setItemToDelete(extracurricular);
    setDeleteType("extracurricular");
    setIsDeleteDialogOpen(true);
  };

  // Confirm item deletion
  const confirmDelete = async () => {
    if (!itemToDelete) return;

    setIsSaving(true);

    try {
      let updatedUniversity = { ...localUniversity };

      if (deleteType === "athletic") {
        // Create a new array without the deleted athletic
        const updatedAthletics = localAthletics.filter(
          (athletic) => athletic.id !== itemToDelete.id
        );

        // Update local state for immediate UI feedback
        setLocalAthletics(updatedAthletics);

        // Update the university object
        updatedUniversity = {
          ...updatedUniversity,
          athletics: updatedAthletics,
        };
      } else {
        // Create a new array without the deleted extracurricular
        const updatedExtracurriculars = localExtracurriculars.filter(
          (extracurricular) => extracurricular.id !== itemToDelete.id
        );

        // Update local state for immediate UI feedback
        setLocalExtracurriculars(updatedExtracurriculars);

        // Update the university object
        updatedUniversity = {
          ...updatedUniversity,
          extracurriculars: updatedExtracurriculars,
        };
      }

      // Update local university state
      setLocalUniversity(updatedUniversity);

      // Save directly to API without navigation
      const success = await saveToAPI(updatedUniversity, false);

      if (success) {
        toast.success(
          `${deleteType === "athletic" ? "Athletic" : "Extracurricular"} "${
            itemToDelete.title
          }" deleted successfully`
        );
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Delete failed:", error);
      toast.error("Failed to delete item");

      // Revert to original state if save fails
      setLocalAthletics(
        Array.isArray(university.athletics) ? [...university.athletics] : []
      );
      setLocalExtracurriculars(
        Array.isArray(university.extracurriculars)
          ? [...university.extracurriculars]
          : []
      );
      setLocalUniversity({ ...university });
    } finally {
      setIsSaving(false);
      setIsDeleteDialogOpen(false);
      setItemToDelete(null);
    }
  };

  // Add or update an athletic program
  const addOrUpdateAthletic = async () => {
    if (!newAthletic.title || !newAthletic.division) return;

    setIsSaving(true);

    try {
      let updatedAthletics: Athletic[];

      if (editingAthleticId !== null) {
        // Update existing athletic
        updatedAthletics = localAthletics.map((athletic) =>
          athletic.id === editingAthleticId
            ? {
                ...athletic,
                title: newAthletic.title || "",
                gender: newAthletic.gender || "Male",
                division: newAthletic.division || "",
              }
            : athletic
        );
      } else {
        // Add new athletic with temporary UUID
        const athleticToAdd: Athletic = {
          id: `temp-${crypto.randomUUID()}`,
          title: newAthletic.title || "",
          gender: newAthletic.gender || "Male",
          division: newAthletic.division || "",
        };
        updatedAthletics = [...localAthletics, athleticToAdd];
      }

      // Update local state for immediate UI feedback
      setLocalAthletics(updatedAthletics);

      // Create a new university object with the updated athletics
      const updatedUniversity = {
        ...localUniversity,
        athletics: updatedAthletics,
      };

      // Update local university state
      setLocalUniversity(updatedUniversity);

      // Save directly to API without navigation
      const success = await saveToAPI(updatedUniversity, false);

      if (success) {
        const actionText = editingAthleticId !== null ? "updated" : "added";
        toast.success(
          `Athletic program "${newAthletic.title}" ${actionText} successfully`
        );

        // Reset form state after successful save
        setNewAthletic(getEmptyAthletic());
        setEditingAthleticId(null);
        setShowAddForm(false);
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Save failed:", error);
      toast.error("Failed to save athletic program");

      // Revert to original state if save fails
      setLocalAthletics(
        Array.isArray(university.athletics) ? [...university.athletics] : []
      );
      setLocalUniversity({ ...university });
    } finally {
      setIsSaving(false);
    }
  };

  // Add or update an extracurricular activity
  const addOrUpdateExtracurricular = async () => {
    if (!newExtracurricular.title) return;

    setIsSaving(true);

    try {
      let updatedExtracurriculars: Extracurricular[];

      if (editingExtracurricularId !== null) {
        // Update existing extracurricular
        updatedExtracurriculars = localExtracurriculars.map(
          (extracurricular) =>
            extracurricular.id === editingExtracurricularId
              ? {
                  ...extracurricular,
                  title: newExtracurricular.title || "",
                }
              : extracurricular
        );
      } else {
        // Add new extracurricular with temporary UUID
        const extracurricularToAdd: Extracurricular = {
          id: `temp-${crypto.randomUUID()}`,
          title: newExtracurricular.title || "",
        };
        updatedExtracurriculars = [
          ...localExtracurriculars,
          extracurricularToAdd,
        ];
      }

      // Update local state for immediate UI feedback
      setLocalExtracurriculars(updatedExtracurriculars);

      // Create a new university object with the updated extracurriculars
      const updatedUniversity = {
        ...localUniversity,
        extracurriculars: updatedExtracurriculars,
      };

      // Update local university state
      setLocalUniversity(updatedUniversity);

      // Save directly to API without navigation
      const success = await saveToAPI(updatedUniversity, false);

      if (success) {
        const actionText =
          editingExtracurricularId !== null ? "updated" : "added";
        toast.success(
          `Extracurricular activity "${newExtracurricular.title}" ${actionText} successfully`
        );

        // Reset form state after successful save
        setNewExtracurricular(getEmptyExtraCurricular());
        setEditingExtracurricularId(null);
        setShowAddForm(false);
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Save failed:", error);
      toast.error("Failed to save extracurricular activity");

      // Revert to original state if save fails
      setLocalExtracurriculars(
        Array.isArray(university.extracurriculars)
          ? [...university.extracurriculars]
          : []
      );
      setLocalUniversity({ ...university });
    } finally {
      setIsSaving(false);
    }
  };

  // Handle input changes for athletic fields
  const handleAthleticInputChange = (field: keyof Athletic, value: any) => {
    setNewAthletic((prev) => ({ ...prev, [field]: value }));
  };

  // Handle input changes for extracurricular fields
  const handleExtracurricularInputChange = (
    field: keyof Extracurricular,
    value: any
  ) => {
    setNewExtracurricular((prev) => ({ ...prev, [field]: value }));
  };

  // Handle athletics refetch
  const handleAthleticsRefetchClick = () => {
    if (localAthletics.length > 0) {
      setShowAthleticsRefetchDialog(true);
    } else {
      handleAthleticsRefetchConfirm();
    }
  };

  const handleAthleticsRefetchConfirm = async () => {
    setShowAthleticsRefetchDialog(false);
    setIsRefetchingAthletics(true);

    const location = `${university.city || ""}, ${university.state || ""}`.trim();
    
    try {
      const result = await refetchUniversityAthletics(
        university.id,
        university.name,
        location
      );

      if (result.success) {
        toast.success(
          `Successfully refetched athletics!\n${result.totalInserted} athletic program(s) inserted`,
          { duration: 5000 }
        );
        router.refresh();
      } else {
        toast.error(result.error || "Failed to refetch athletics");
      }
    } catch (error) {
      console.error("Error refetching athletics:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsRefetchingAthletics(false);
    }
  };

  // Handle extracurriculars refetch
  const handleExtracurricularsRefetchClick = () => {
    if (localExtracurriculars.length > 0) {
      setShowExtracurricularsRefetchDialog(true);
    } else {
      handleExtracurricularsRefetchConfirm();
    }
  };

  const handleExtracurricularsRefetchConfirm = async () => {
    setShowExtracurricularsRefetchDialog(false);
    setIsRefetchingExtracurriculars(true);

    const location = `${university.city || ""}, ${university.state || ""}`.trim();
    
    try {
      const result = await refetchUniversityExtracurriculars(
        university.id,
        university.name,
        location
      );

      if (result.success) {
        toast.success(
          `Successfully refetched extracurriculars!\n${result.totalInserted} extracurricular(s) inserted`,
          { duration: 5000 }
        );
        router.refresh();
      } else {
        toast.error(result.error || "Failed to refetch extracurriculars");
      }
    } catch (error) {
      console.error("Error refetching extracurriculars:", error);
      toast.error("An unexpected error occurred");
    } finally {
      setIsRefetchingExtracurriculars(false);
    }
  };

  // Save all changes (used by the Save & Continue button)
  const handleSaveAll = async () => {
    setIsSaving(true);

    try {
      // Create a new university object with the current athletics and extracurriculars
      const updatedUniversity = {
        ...localUniversity,
        athletics: localAthletics,
        extracurriculars: localExtracurriculars,
      };

      // Save directly to API with navigation
      const success = await saveToAPI(updatedUniversity, true);

      if (success) {
        toast.success("Campus life information saved successfully");
      } else {
        throw new Error("Failed to save changes");
      }
    } catch (error) {
      console.error("Save failed:", error);
      toast.error("Failed to save campus life information");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="athletics">Athletics</TabsTrigger>
            <TabsTrigger value="extracurriculars">Extracurriculars</TabsTrigger>
          </TabsList>

          <TabsContent value="athletics" className="space-y-4 pt-4">
            {/* Refetch Athletics Button */}
            <div className="flex justify-end">
              <Button
                onClick={handleAthleticsRefetchClick}
                disabled={isRefetchingAthletics}
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1.5 bg-white hover:bg-blue-50 border-blue-200 text-blue-700 hover:text-blue-800"
              >
                <RefreshCw className={`h-3 w-3 ${isRefetchingAthletics ? "animate-spin" : ""}`} />
                {isRefetchingAthletics ? "Refetching..." : "Refetch Athletics"}
              </Button>
            </div>
            <div className="flex w-full gap-5">
              <div className="w-[30%] space-y-4">
                <div className="space-y-3">
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-3 w-3 text-muted-foreground" />
                    <Input
                      placeholder="Search athletics..."
                      value={athleticsSearchQuery}
                      onChange={(e) => setAthleticsSearchQuery(e.target.value)}
                      className="pl-7 h-8 text-xs"
                    />
                  </div>
                </div>
                <ScrollArea className="h-80 mt-2 w-full rounded-md border pb-4">
                  <div className="flex flex-col gap-2 px-2">
                    {(() => {
                      const { groups, ungrouped } = groupAthletics(
                        filteredAthletics.sort((a, b) =>
                          a.title.localeCompare(b.title)
                        )
                      );
                      const hasGroups = Object.keys(groups).length > 0;
                      const hasUngrouped = ungrouped.length > 0;

                      return (
                        <>
                          <Accordion type="multiple" className="w-full">
                            {Object.entries(groups).map(
                              ([gender, athletics]) => (
                                <AccordionItem key={gender} value={gender}>
                                  <AccordionTrigger className="text-xs py-2">
                                    {gender} ({athletics.length})
                                  </AccordionTrigger>
                                  <AccordionContent>
                                    <div className="flex flex-col gap-1 pl-2">
                                      {athletics.map((sport: Athletic) => (
                                        <div
                                          key={sport.id}
                                          className="flex justify-between items-center gap-2 p-1 rounded"
                                        >
                                          <Tooltip delayDuration={300}>
                                            <TooltipTrigger asChild>
                                              <Button
                                                variant="ghost"
                                                className="flex-1 w-14 text-xs justify-start truncate"
                                              >
                                                <span className="truncate w-full text-left">
                                                  {sport.title}
                                                </span>
                                              </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                              <p className="text-xs">
                                                {sport.title}
                                              </p>
                                            </TooltipContent>
                                          </Tooltip>
                                          <div className="flex gap-1">
                                            <Tooltip delayDuration={300}>
                                              <TooltipTrigger asChild>
                                                <Button
                                                  variant="ghost"
                                                  size="icon"
                                                  className="h-6 w-6 shrink-0"
                                                  onClick={() =>
                                                    loadSportForEdit(sport)
                                                  }
                                                >
                                                  <Pencil className="h-3 w-3" />
                                                </Button>
                                              </TooltipTrigger>
                                              <TooltipContent>
                                                <p className="text-xs">
                                                  Edit athletic
                                                </p>
                                              </TooltipContent>
                                            </Tooltip>
                                            <Tooltip delayDuration={300}>
                                              <TooltipTrigger asChild>
                                                <Button
                                                  variant="ghost"
                                                  size="icon"
                                                  className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                                                  onClick={() =>
                                                    handleDeleteAthletic(sport)
                                                  }
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </Button>
                                              </TooltipTrigger>
                                              <TooltipContent>
                                                <p className="text-xs">
                                                  Delete athletic
                                                </p>
                                              </TooltipContent>
                                            </Tooltip>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </AccordionContent>
                                </AccordionItem>
                              )
                            )}

                            {hasUngrouped && (
                              <AccordionItem value="other">
                                <AccordionTrigger className="text-xs py-2">
                                  Other ({ungrouped.length})
                                </AccordionTrigger>
                                <AccordionContent>
                                  <div className="flex flex-col gap-1 pl-2">
                                    {ungrouped.map((sport: Athletic) => (
                                      <div
                                        key={sport.id}
                                        className="flex justify-between items-center gap-2 p-1 rounded"
                                      >
                                        <Tooltip delayDuration={300}>
                                          <TooltipTrigger asChild>
                                            <Button
                                              variant="ghost"
                                              className="flex-1 w-14 text-xs justify-start truncate"
                                            >
                                              <span className="truncate w-full text-left">
                                                {sport.title}
                                              </span>
                                            </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            <p className="text-xs">
                                              {sport.title}
                                            </p>
                                          </TooltipContent>
                                        </Tooltip>
                                        <div className="flex gap-1">
                                          <Tooltip delayDuration={300}>
                                            <TooltipTrigger asChild>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 shrink-0"
                                                onClick={() =>
                                                  loadSportForEdit(sport)
                                                }
                                              >
                                                <Pencil className="h-3 w-3" />
                                              </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                              <p className="text-xs">
                                                Edit athletic
                                              </p>
                                            </TooltipContent>
                                          </Tooltip>
                                          <Tooltip delayDuration={300}>
                                            <TooltipTrigger asChild>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                                                onClick={() =>
                                                  handleDeleteAthletic(sport)
                                                }
                                              >
                                                <Trash2 className="h-3 w-3" />
                                              </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                              <p className="text-xs">
                                                Delete athletic
                                              </p>
                                            </TooltipContent>
                                          </Tooltip>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </AccordionContent>
                              </AccordionItem>
                            )}
                          </Accordion>

                          {localAthletics.length === 0 && (
                            <div className="py-4 text-center text-sm text-muted-foreground">
                              No athletic programs added yet. Click the + button
                              to add one.
                            </div>
                          )}
                          {localAthletics.length > 0 &&
                            filteredAthletics.length === 0 && (
                              <div className="py-4 text-center text-sm text-muted-foreground">
                                No athletics match your search.
                              </div>
                            )}
                        </>
                      );
                    })()}
                  </div>
                </ScrollArea>

                {/* Add Athletic Button - Moved to bottom */}
                <div className="flex justify-center">
                  <Button
                    onClick={handleShowAddSport}
                    className="w-full h-8 text-xs"
                    variant="outline"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add Athletic Program
                  </Button>
                </div>
              </div>

              {showAddForm && (
                <Card className="w-[70%]">
                  <CardContent className="pt-4">
                    <div className="space-y-4">
                      <h3 className="text-md font-medium">
                        {editingAthleticId !== null
                          ? "Edit Athletic Program"
                          : "Add Athletic Program"}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <InputGroup
                            label="Program Title"
                            id="athletic-title"
                            value={newAthletic.title || ""}
                            onChange={(v) =>
                              handleAthleticInputChange("title", v)
                            }
                          />
                          {editingAthleticId !== null && (
                            <div className="flex justify-end">
                              <SourcesPopover
                                field="Athletic Title"
                                sources={boundGetSources(
                                  `athletics.${editingAthleticId}.title`
                                )}
                              />
                            </div>
                          )}
                        </div>

                        <div className="grid gap-2">
                          <Label className="text-xs" htmlFor="athletic-gender">
                            Gender
                          </Label>
                          <Select
                            value={newAthletic.gender || "Male"}
                            onValueChange={(value) =>
                              handleAthleticInputChange("gender", value)
                            }
                          >
                            <SelectTrigger
                              className="text-xs h-8"
                              id="athletic-gender"
                            >
                              <SelectValue placeholder="Select gender" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Male">Male</SelectItem>
                              <SelectItem value="Female">Female</SelectItem>
                              <SelectItem value="Coed">Co-ed</SelectItem>
                            </SelectContent>
                          </Select>
                          {editingAthleticId !== null && (
                            <div className="flex justify-end">
                              <SourcesPopover
                                field="Athletic Gender"
                                sources={boundGetSources(
                                  `athletics.${editingAthleticId}.gender`
                                )}
                              />
                            </div>
                          )}
                        </div>

                        {/* <div>
                          <InputGroup
                            label="Division"
                            id="athletic-division"
                            value={newAthletic.division || ""}
                            onChange={(v) =>
                              handleAthleticInputChange("division", v)
                            }
                          />
                          {editingAthleticId !== null && (
                            <div className="flex justify-end">
                              <SourcesPopover field="Athletic Division" sources={boundGetSources(`athletics.${editingAthleticId}.division`)} />
                            </div>
                          )}
                        </div> */}

                        <div className="grid gap-2">
                          <Label className="text-xs" htmlFor="athletic-div-num">
                            Division
                          </Label>

                          <Select
                            value={newAthletic.division || "Division I"}
                            onValueChange={(value) =>
                              handleAthleticInputChange("division", value)
                            }
                          >
                            <SelectTrigger
                              className="text-xs h-8"
                              id="athletic-div-num"
                            >
                              <SelectValue placeholder="Select division" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Division I">
                                Division I
                              </SelectItem>
                              <SelectItem value="Division II">
                                Division II
                              </SelectItem>
                              <SelectItem value="Division III">
                                Division III
                              </SelectItem>
                              <SelectItem value="NAIA">NAIA</SelectItem>
                            </SelectContent>
                          </Select>
                          {editingAthleticId !== null && (
                            <div className="flex justify-end">
                              <SourcesPopover
                                field="Athletic Division Number"
                                sources={boundGetSources(
                                  `athletics.${editingAthleticId}.div_num`
                                )}
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-end space-x-2 pt-2">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setShowAddForm(false);
                            setEditingAthleticId(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={addOrUpdateAthletic}
                          disabled={
                            isSaving ||
                            !newAthletic.title ||
                            !newAthletic.division
                          }
                        >
                          {isSaving
                            ? "Saving..."
                            : editingAthleticId !== null
                              ? "Update Athletic Program"
                              : "Add Athletic Program"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="extracurriculars" className="space-y-4 pt-4">
            {/* Refetch Extracurriculars Button */}
            <div className="flex justify-end">
              <Button
                onClick={handleExtracurricularsRefetchClick}
                disabled={isRefetchingExtracurriculars}
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1.5 bg-white hover:bg-blue-50 border-blue-200 text-blue-700 hover:text-blue-800"
              >
                <RefreshCw className={`h-3 w-3 ${isRefetchingExtracurriculars ? "animate-spin" : ""}`} />
                {isRefetchingExtracurriculars ? "Refetching..." : "Refetch Extracurriculars"}
              </Button>
            </div>
            <div className="flex w-full gap-5">
              <div className="w-[30%] space-y-4">
                <div className="space-y-3">
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-3 w-3 text-muted-foreground" />
                    <Input
                      placeholder="Search extracurriculars..."
                      value={extracurricularsSearchQuery}
                      onChange={(e) =>
                        setExtracurricularsSearchQuery(e.target.value)
                      }
                      className="pl-7 h-8 text-xs"
                    />
                  </div>
                </div>
                <ScrollArea className="h-80 mt-2 w-full rounded-md border pb-4">
                  <div className="flex flex-col gap-2 p-2">
                    {filteredExtracurriculars
                      .sort((a, b) => a.title.localeCompare(b.title))
                      .map((curricular: Extracurricular) => (
                        <div
                          key={curricular.id}
                          className="flex justify-between items-center gap-2 p-1 rounded"
                        >
                          <Tooltip delayDuration={300}>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                className="flex-1 w-14 text-xs justify-start truncate"
                              >
                                <span className="truncate w-full text-left">
                                  {curricular.title}
                                </span>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="text-xs">{curricular.title}</p>
                            </TooltipContent>
                          </Tooltip>
                          <div className="flex gap-1">
                            <Tooltip delayDuration={300}>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 shrink-0"
                                  onClick={() =>
                                    loadCurricularForEdit(curricular)
                                  }
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">Edit extracurricular</p>
                              </TooltipContent>
                            </Tooltip>
                            <Tooltip delayDuration={300}>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                                  onClick={() =>
                                    handleDeleteExtracurricular(curricular)
                                  }
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">
                                  Delete extracurricular
                                </p>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                      ))}
                    {localExtracurriculars.length === 0 && (
                      <div className="py-4 text-center text-sm text-muted-foreground">
                        No extracurricular activities added yet. Click the +
                        button to add one.
                      </div>
                    )}
                    {localExtracurriculars.length > 0 &&
                      filteredExtracurriculars.length === 0 && (
                        <div className="py-4 text-center text-sm text-muted-foreground">
                          No extracurriculars match your search.
                        </div>
                      )}
                  </div>
                </ScrollArea>

                {/* Add Extracurricular Button - Moved to bottom */}
                <div className="flex justify-center">
                  <Button
                    onClick={handleShowAddExtraCurricular}
                    className="w-full h-8 text-xs"
                    variant="outline"
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add Extracurricular
                  </Button>
                </div>
              </div>

              {showAddForm && (
                <Card className="flex-1">
                  <CardContent className="pt-4">
                    <div className="space-y-4">
                      <h3 className="text-md font-medium">
                        {editingExtracurricularId !== null
                          ? "Edit Extracurricular Activity"
                          : "Add Extracurricular Activity"}
                      </h3>

                      <div className="w-full">
                        <InputGroup
                          label="Activity Name"
                          id="extracurricular-title"
                          placeholder="e.g., Chess Club, Drama Society, Debate Team"
                          value={newExtracurricular.title || ""}
                          onChange={(v) =>
                            handleExtracurricularInputChange("title", v)
                          }
                        />
                        {editingExtracurricularId !== null && (
                          <div className="flex justify-end mt-2">
                            <SourcesPopover
                              field="Extra-Curricular Activity"
                              sources={boundGetSources(
                                `extracurriculars.${editingExtracurricularId}.title`
                              )}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end space-x-2 pt-2">
                        <Button
                          variant="outline"
                          onClick={() => {
                            setShowAddForm(false);
                            setEditingExtracurricularId(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          onClick={addOrUpdateExtracurricular}
                          disabled={isSaving || !newExtracurricular.title}
                        >
                          {isSaving
                            ? "Saving..."
                            : editingExtracurricularId !== null
                              ? "Update"
                              : "Add Activity"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        </Tabs>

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
                This will permanently delete the{" "}
                {deleteType === "athletic"
                  ? "athletic program"
                  : "extracurricular activity"}{" "}
                "{itemToDelete?.title}". This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDelete}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={isSaving}
              >
                {isSaving ? "Deleting..." : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Athletics Refetch Confirmation Dialog */}
        <AlertDialog open={showAthleticsRefetchDialog} onOpenChange={setShowAthleticsRefetchDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Refetch Athletics with AI?</AlertDialogTitle>
              <AlertDialogDescription>
                This will delete all {localAthletics.length} existing athletic program{localAthletics.length !== 1 ? "s" : ""} for{" "}
                <strong>{university.name}</strong> and fetch fresh data using AI with Google Search.
                <br />
                <br />
                This action cannot be undone. The AI will search for all current athletic programs
                offered by the university and populate them automatically.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isRefetchingAthletics}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleAthleticsRefetchConfirm}
                disabled={isRefetchingAthletics}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isRefetchingAthletics ? "Refetching..." : "Continue"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Extracurriculars Refetch Confirmation Dialog */}
        <AlertDialog open={showExtracurricularsRefetchDialog} onOpenChange={setShowExtracurricularsRefetchDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Refetch Extracurriculars with AI?</AlertDialogTitle>
              <AlertDialogDescription>
                This will delete all {localExtracurriculars.length} existing extracurricular{localExtracurriculars.length !== 1 ? "s" : ""} for{" "}
                <strong>{university.name}</strong> and fetch fresh data using AI with Google Search.
                <br />
                <br />
                This action cannot be undone. The AI will search for all current extracurricular activities
                offered by the university and populate them automatically.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isRefetchingExtracurriculars}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleExtracurricularsRefetchConfirm}
                disabled={isRefetchingExtracurriculars}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isRefetchingExtracurriculars ? "Refetching..." : "Continue"}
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
  placeholder,
}: {
  label: string;
  id: string;
  value: string | number | null | undefined;
  onChange: (val: string) => void;
  type?: string;
  placeholder?: string;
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
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
      />
    </div>
  );
}
