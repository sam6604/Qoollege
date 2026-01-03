"use client";

import type React from "react";
import { useState, useEffect, useTransition } from "react";
import { X, Plus } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import { Label } from "@/components/ui/label";
import { GraduationCap, Edit } from "lucide-react";
import {
  getEducations,
  getHighschools,
  createEducation,
  updateEducation,
  deleteEducation,
  createHighschool,
} from "@/lib/actions/education";
import dynamic from "next/dynamic";

const CreatableSelect = dynamic(() => import("react-select/creatable"), {
  ssr: false,
});
import { type EducationData, educationSchema } from "@/types/onboarding";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import Loader from "../ui/loader";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

interface School {
  id: string;
  name: string | null;
  city?: string | null;
  state?: string | null;
  website?: string | null;
  type?: string | null;
}

interface EducationProps {
  userData: any; // User data from server
}

export default function EducationContent({ userData }: EducationProps) {
  const [educations, setEducations] = useState<EducationData["educations"]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [formData, setFormData] = useState({
    school: null as School | null,
    graduationYear: "",
    gpa: null as number | null,
    currentlyStudying: false,
    act: null as number | null,
    sat: null as number | null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();
  const [isCreatingSchool, setIsCreatingSchool] = useState(false);
  const [isFormModified, setIsFormModified] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [workToDelete, setWorkToDelete] = useState<string | null>(null);

  const currentYear = new Date().getFullYear() + 5;
  const years = Array.from(
    { length: currentYear - 2016 + 1 },
    (_, i) => 2016 + i
  );

  useEffect(() => {
    if (editingId) {
      // Find the original education being edited
      const originalEducation = educations.find((edu) => edu.id === editingId);

      if (originalEducation) {
        // Check if any field has been modified
        const isModified =
          originalEducation.school?.id !== formData.school?.id ||
          originalEducation.graduationYear !== formData.graduationYear ||
          originalEducation.gpa !== formData.gpa ||
          originalEducation.currentlyStudying !== formData.currentlyStudying ||
          originalEducation.act !== formData.act ||
          originalEducation.sat !== formData.sat;

        setIsFormModified(isModified);
      }
    } else {
      // For new entries, check if required fields are filled
      const isValid =
        formData.school !== null && formData.graduationYear !== "";

      setIsFormModified(isValid);
    }
  }, [formData, editingId, educations]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch educations and schools in parallel
        const [educationsResult, schoolsResult] = await Promise.all([
          getEducations(),
          getHighschools(),
        ]);

        // Handle educations result
        if (educationsResult.success && "data" in educationsResult) {
          setEducations(educationsResult.data as any);
          // If no educations, open the form directly
          if (educationsResult.data.length === 0) {
            setIsAdding(true);
          }
        } else {
          toast.error(
            "error" in educationsResult
              ? educationsResult.error
              : "Failed to load education details"
          );
        }

        // Handle schools result
        if (schoolsResult.success && "data" in schoolsResult) {
          setSchools(schoolsResult.data);
        } else {
          toast.error(
            "error" in schoolsResult
              ? schoolsResult.error
              : "Failed to load schools"
          );
        }
      } catch (error: any) {
        console.error("Error fetching data:", error);
        toast.error("Failed to load data");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const validateForm = () => {
    try {
      const singleEducation = educationSchema.shape.educations.element.parse({
        id: editingId || crypto.randomUUID(),
        ...formData,
        school: formData.school || {
          id: "",
          name: "",
          city: "",
          state: "",
          website: "",
        },
        gpa: formData.gpa,
        act: formData.act,
        sat: formData.sat,
      });
      setErrors({});
      return singleEducation;
    } catch (error: any) {
      console.log(error);
      const newErrors: Record<string, string> = {};
      if (error.errors) {
        error.errors.forEach((err: any) => {
          const field = err.path[err.path.length - 1];
          newErrors[field] = err.message;
        });
      }
      setErrors(newErrors);
      return null;
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    // Handle numeric fields with parsing
    const numericFields = ["gpa", "act", "sat"];

    if (numericFields.includes(name)) {
      if (value === "") {
        setFormData((prev) => ({
          ...prev,
          [name]: null,
        }));
      } else {
        const parsedValue = parseFloat(value);

        if (isNaN(parsedValue)) {
          setFormData((prev) => ({
            ...prev,
            [name]: null,
          }));
        } else {
          if (name === "gpa") {
            let clampedValue = parsedValue > 4 ? 4 : parsedValue;
            clampedValue = parseFloat(clampedValue.toFixed(2));

            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));
          } else if (name === "act") {
            const clampedValue = parsedValue > 36 ? 36 : parsedValue;
            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));
          } else if (name === "sat") {
            const clampedValue = parsedValue > 1600 ? 1600 : parsedValue;
            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));
          }
        }
      }
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }

    // Clear errors if the field is modified
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const handleCreateSchool = async (schoolName: string) => {
    if (!schoolName) return;

    setFormData((prev) => ({ ...prev, school: null }));
    setIsCreatingSchool(true);

    try {
      const result = await createHighschool(schoolName);

      if (!result.success) {
        toast.error(
          "error" in result ? result.error : "Failed to create school"
        );
        setFormData((prev) => ({ ...prev, school: null }));
        return;
      }

      if ("data" in result) {
        toast.success("New school added successfully");
        setSchools((prevSchools) => [...prevSchools, result.data]);
        setFormData((prev) => ({ ...prev, school: result.data }));
      }
    } catch (error: any) {
      console.error("Error creating new school:", error);
      toast.error("Failed to create new school");
      setFormData((prev) => ({ ...prev, school: null }));
    } finally {
      setIsCreatingSchool(false);
    }
  };

  const handleSchoolChange = (selectedOption: School | null) => {
    if (!isCreatingSchool) {
      setFormData((prev) => ({ ...prev, school: selectedOption }));
      if (errors.school) {
        setErrors((prev) => ({ ...prev, school: "" }));
      }
    }
  };

  const handleDelete = async (id: string) => {
    startTransition(async () => {
      try {
        const result = await deleteEducation(id);

        if (!result.success) {
          toast.error(
            "error" in result ? result.error : "Failed to delete education"
          );
          return;
        }

        setEducations((prev) => prev.filter((edu) => edu.id !== id));
        toast.success("Education deleted successfully");
      } catch (error: any) {
        console.error("Error deleting education:", error);
        toast.error("Failed to delete education");
      }
    });
  };

  const handleEdit = (education: any) => {
    // Find the school object from the schools array
    const schoolObj = schools.find(
      (school) => school.id === education.school.id
    ) || {
      id: education.school.id,
      name: education.school.name,
      city: education.school.city,
      state: education.school.state,
      website: education.school.website,
      type: null,
    };

    // Set form data with the education details
    setFormData({
      school: schoolObj,
      graduationYear: education.graduationYear,
      gpa: education.gpa !== null ? Number(education.gpa) : null,
      currentlyStudying: education.currentlyStudying || false,
      act: education.act !== null ? Number(education.act) : null,
      sat: education.sat !== null ? Number(education.sat) : null,
    });

    // Set editing ID and show the form
    setEditingId(education.id);
    setIsAdding(true);
    setErrors({});
    setIsFormModified(false);
  };

  const validateGraduationYear = () => {
    if (formData.currentlyStudying && !formData.graduationYear) {
      setErrors((prevErrors) => ({
        ...prevErrors,
        graduationYear: "",
      }));
      return true;
    }

    if (formData.currentlyStudying && formData.graduationYear === "") {
      return true;
    }

    const graduationYear = parseInt(formData.graduationYear, 10);
    const birthYear = new Date(userData.dateOfBirth).getFullYear() + 10;
    const currentYear = new Date().getFullYear() + 5;

    if (
      (!isNaN(graduationYear) && graduationYear <= birthYear) ||
      graduationYear > currentYear
    ) {
      setErrors((prevErrors) => ({
        ...prevErrors,
        graduationYear: `Graduation year must be between ${birthYear} & ${currentYear}`,
      }));
      return false;
    } else {
      setErrors((prevErrors) => ({
        ...prevErrors,
        graduationYear: "",
      }));
      return true;
    }
  };

  const handleAdd = async () => {
    const validatedEducation = validateForm();
    const validateGrad = validateGraduationYear();

    if (!validateGrad) {
      return;
    }

    if (!validatedEducation) {
      toast.error("Please fill in all required fields correctly");
      return;
    }

    startTransition(async () => {
      try {
        const educationData = {
          highschoolId: formData.school?.id || "",
          graduationYear:
            formData.currentlyStudying && !formData.graduationYear
              ? undefined
              : Number(formData.graduationYear),
          cgpa: formData.gpa ?? undefined,
          currentlyStudying: formData.currentlyStudying,
          act: formData.act ?? undefined,
          sat: formData.sat ?? undefined,
        };

        let result;
        if (editingId) {
          result = await updateEducation({
            id: editingId,
            ...educationData,
          });
        } else {
          result = await createEducation(educationData);
        }

        if (!result.success) {
          toast.error(
            "error" in result
              ? result.error
              : `Failed to ${editingId ? "update" : "save"} education details`
          );
          return;
        }

        toast.success(
          `Education details ${editingId ? "updated" : "saved"} successfully`
        );

        if (editingId) {
          setEducations((prev) =>
            prev.map((edu) =>
              edu.id === editingId
                ? {
                    ...validatedEducation,
                    id: editingId,
                  }
                : edu
            )
          );
        } else {
          // Refresh the data to get the complete education record
          const educationsResult = await getEducations();
          if (educationsResult.success && "data" in educationsResult) {
            setEducations(educationsResult.data as any);
          }
        }

        // Reset form
        setIsAdding(false);
        setEditingId(null);
        setFormData({
          school: null,
          graduationYear: "",
          gpa: null,
          currentlyStudying: false,
          act: null,
          sat: null,
        });
      } catch (error: any) {
        console.error("Error:", error);
        toast.error("Something went wrong");
      }
    });
  };

  const EducationSkeleton = () => (
    <div className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-xs">
      <div className="flex gap-4">
        <Skeleton className="w-16 h-16 rounded-lg" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <div className="grid grid-cols-3 gap-x-12">
            <div>
              <Skeleton className="h-4 w-24 mb-1" />
              <Skeleton className="h-4 w-20" />
            </div>
            <div>
              <Skeleton className="h-4 w-24 mb-1" />
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="w-8 h-8 rounded-full" />
        <Skeleton className="w-8 h-8 rounded-full" />
      </div>
    </div>
  );

  const handleConfirmDelete = (id: string) => {
    setWorkToDelete(id);
    setConfirmDialogOpen(true);
  };

  const confirmDelete = () => {
    if (workToDelete) {
      handleDelete(workToDelete);
      setWorkToDelete(null);
    }
  };

  return (
    <>
      {loading ? (
        <EducationSkeleton />
      ) : (
        <>
          <div className="space-y-6 mt-8">
            <>
              {educations.map((education) => (
                <div
                  key={education.id}
                  className="flex flex-col sm:flex-row sm:items-start justify-between p-4 sm:p-6 rounded-lg border bg-card text-card-foreground shadow-xs gap-4 sm:gap-0"
                >
                  <div className="flex flex-col sm:flex-row gap-4 w-full">
                    <div className="space-y-2 sm:space-y-3 w-full">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-3 sm:p-4 bg-primary/10 rounded-lg flex items-center justify-center">
                            <GraduationCap className="size-6 sm:size-7 text-primary" />
                          </div>
                          <h3 className="font-semibold text-sm sm:text-base md:text-lg">
                            {education.school.name || "Unknown School"}
                          </h3>
                        </div>

                        {/* Mobile action buttons */}
                        <div className="flex gap-1 sm:hidden">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(education)}
                            disabled={isPending}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          {educations.length !== 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleConfirmDelete(education.id)}
                              disabled={isPending}
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 md:gap-x-8 lg:gap-x-12">
                        <div>
                          <p className="font-medium text-xs sm:text-sm">
                            Graduation Year
                          </p>
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            {education.graduationYear &&
                            education.graduationYear !== "null"
                              ? education.graduationYear
                              : "N/A"}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium text-xs sm:text-sm">GPA</p>
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            {education.gpa !== null
                              ? education.gpa.toFixed(2)
                              : "N/A"}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium text-xs sm:text-sm">ACT</p>
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            {education.act !== null ? education.act : "N/A"}
                          </p>
                        </div>
                        <div>
                          <p className="font-medium text-xs sm:text-sm">SAT</p>
                          <p className="text-xs sm:text-sm text-muted-foreground">
                            {education.sat !== null ? education.sat : "N/A"}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Desktop action buttons */}
                  <div className="hidden sm:flex gap-2 ml-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEdit(education)}
                      disabled={isPending}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    {educations.length !== 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleConfirmDelete(education.id)}
                        disabled={isPending}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </>
            {isAdding && (
              <div className="space-y-4 p-6 rounded-lg border">
                <div>
                  <Label htmlFor="school">
                    High School <span className="text-red-500">*</span>
                  </Label>
                  <CreatableSelect
                    id="school"
                    isClearable
                    isDisabled={isCreatingSchool}
                    placeholder={
                      isCreatingSchool
                        ? "Creating new school..."
                        : "Select or create a high school..."
                    }
                    options={schools.map((school) => ({
                      value: school.id,
                      label: school.name || "",
                      city: school.city,
                      state: school.state,
                      website: school.website,
                    }))}
                    onChange={(newValue: any) => {
                      const selectedSchool = newValue
                        ? {
                            id: newValue.value,
                            name: newValue.label || null,
                            city: newValue.city || null,
                            state: newValue.state || null,
                            website: newValue.website || null,
                            type: newValue.type || null,
                          }
                        : null;
                      handleSchoolChange(selectedSchool);
                    }}
                    onCreateOption={handleCreateSchool}
                    value={
                      formData.school
                        ? {
                            value: formData.school.id,
                            label: formData.school.name || "",
                          }
                        : null
                    }
                    unstyled
                    classNames={{
                      control: ({ isFocused }) =>
                        cn(
                          "dark:bg-background/40 bg-background flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs transition-colors",
                          "placeholder:text-muted-foreground focus-visible:outline-hidden",
                          "disabled:cursor-not-allowed disabled:opacity-50",
                          isFocused && "ring-1 ring-ring",
                          errors.school && "border-destructive ring-destructive"
                        ),
                      placeholder: () => "text-muted-foreground",
                      input: () => "text-sm",
                      menu: () =>
                        "mt-2 rounded-md border bg-popover text-popover-foreground shadow-md py-1",
                      menuList: () => "text-sm",
                      option: ({ isFocused, isSelected }) =>
                        cn(
                          "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 outline-hidden transition-colors",
                          isSelected && "bg-primary text-primary-foreground",
                          isFocused &&
                            !isSelected &&
                            "bg-accent text-accent-foreground",
                          !isFocused &&
                            !isSelected &&
                            "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
                        ),
                      singleValue: () => "text-foreground",
                      valueContainer: () => "gap-1 flex flex-wrap items-center",
                      clearIndicator: () =>
                        "p-1 text-muted-foreground hover:text-foreground",
                      dropdownIndicator: () =>
                        "p-1 text-muted-foreground hover:text-foreground",
                      indicatorSeparator: () => "bg-input mx-2 my-2 w-px",
                      noOptionsMessage: () =>
                        "text-muted-foreground p-2 text-sm",
                      loadingIndicator: () => "text-muted-foreground",
                      loadingMessage: () => "text-muted-foreground p-2 text-sm",
                    }}
                    components={{
                      LoadingIndicator: () => (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-900"></div>
                      ),
                    }}
                  />
                  {errors.school && (
                    <p className="text-sm text-destructive mt-1">
                      {errors.school}
                    </p>
                  )}
                </div>
                <div className="flex items-center space-x-2 mt-4">
                  <Switch
                    id="currentlyStudying"
                    checked={formData.currentlyStudying}
                    onCheckedChange={(checked) => {
                      setFormData((prev) => ({
                        ...prev,
                        currentlyStudying: checked,
                      }));
                    }}
                  />
                  <Label htmlFor="currentlyStudying">Currently studying</Label>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="Graduation Year">
                      {formData.currentlyStudying ? (
                        "Graduation Year (Tentative)"
                      ) : (
                        <>
                          Graduation Year{" "}
                          <span className="text-red-500">*</span>
                        </>
                      )}
                    </Label>
                    <Select
                      onValueChange={(value) =>
                        setFormData({ ...formData, graduationYear: value })
                      }
                      defaultValue={formData.graduationYear?.toString()}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select graduation year" />
                      </SelectTrigger>
                      <SelectContent>
                        {years.map((year) => (
                          <SelectItem key={year} value={year.toString()}>
                            {year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {errors.graduationYear && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.graduationYear}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="gpa">
                      {formData.currentlyStudying ? (
                        "Current GPA (if known)"
                      ) : (
                        <>
                          GPA <span className="text-red-500">*</span>
                        </>
                      )}
                    </Label>
                    <Input
                      id="gpa"
                      name="gpa"
                      value={formData.gpa ?? ""}
                      onChange={handleChange}
                      placeholder="Enter GPA"
                      type="number"
                      step="0.01"
                      min="0"
                      max="4"
                      className={errors.gpa ? "border-destructive" : ""}
                    />
                    {errors.gpa && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.gpa}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="act">
                      {formData.currentlyStudying ? (
                        "Current ACT (if known)"
                      ) : (
                        <>
                          ACT <span className="text-red-500">*</span>
                        </>
                      )}
                    </Label>
                    <Input
                      id="act"
                      name="act"
                      value={formData.act ?? ""}
                      onChange={handleChange}
                      placeholder="Enter ACT"
                      type="number"
                      className={errors.act ? "border-destructive" : ""}
                    />
                    {errors.act && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.act}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="sat">
                      {formData.currentlyStudying ? (
                        "Current SAT (if known)"
                      ) : (
                        <>
                          SAT <span className="text-red-500">*</span>
                        </>
                      )}
                    </Label>
                    <Input
                      id="sat"
                      name="sat"
                      value={formData.sat ?? ""}
                      onChange={handleChange}
                      placeholder="Enter SAT"
                      type="number"
                      className={errors.sat ? "border-destructive" : ""}
                    />
                    {errors.sat && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.sat}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-full"
                    onClick={() => {
                      setIsAdding(false);
                      setEditingId(null);
                      setErrors({});
                      setFormData({
                        school: null,
                        graduationYear: "",
                        gpa: null,
                        currentlyStudying: false,
                        act: null,
                        sat: null,
                      });
                    }}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAdd}
                    className={
                      isFormModified && !isPending
                        ? ""
                        : "bg-muted text-muted-foreground cursor-not-allowed rounded-full"
                    }
                    disabled={!isFormModified || isPending}
                  >
                    {isPending
                      ? editingId
                        ? "Updating..."
                        : "Adding..."
                      : editingId
                        ? "Update Education"
                        : "Add Education"}
                  </Button>
                </div>
              </div>
            )}

            {!isAdding && educations.length < 1 && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setIsAdding(true)}
                disabled={isPending}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add {educations.length > 0 ? "Another " : ""}Education
              </Button>
            )}
          </div>
          <ConfirmationDialog
            isOpen={confirmDialogOpen}
            onClose={() => setConfirmDialogOpen(false)}
            onConfirm={confirmDelete}
            title="Delete Education"
            description="Are you sure you want to delete this education? This action cannot be undone."
            confirmText="Delete"
            cancelText="Cancel"
          />
        </>
      )}
    </>
  );
}
