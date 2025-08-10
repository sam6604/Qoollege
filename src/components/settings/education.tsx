"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { X, Plus } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";
import { Label } from "@/components/ui/label";
import { fetchWithAuth } from "@/lib/api";
import { GraduationCap, Edit } from "lucide-react";
import CreatableSelect from "react-select/creatable";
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
import { useQueryClient } from "@tanstack/react-query";

interface School {
  id: string;
  name: string;
  city?: string | null;
  state?: string | null;
  website?: string | null;
  type?: string | null;
}
interface educationProps {
  userData: any; // Update this type based on your actual userData structure
}

export default function EducationContent({ userData }: educationProps) {
  const [educations, setEducations] = useState<EducationData["educations"]>([]);
  const [orginalEducations, setOriginalEducations] = useState<
    EducationData["educations"]
  >([]);
  const [isAdding, setIsAdding] = useState(false);
  const [isDisable, setIsDisable] = useState(false);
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
  const [isCreatingSchool, setIsCreatingSchool] = useState(false);
  const [isFormModified, setIsFormModified] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [workToDelete, setWorkToDelete] = useState<string | null>(null);

  const queryClient = useQueryClient();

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
    const fetchEducations = async () => {
      try {
        let response;

        try {
          response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/?skip=0&limit=100`,
            {
              method: "GET",
            }
          );
        } catch (fetchError) {
          console.error(
            "Network error fetching education details:",
            fetchError
          );
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
          return;
        }

        if (!response.ok) {
          const status = response.status;
          console.error(`HTTP error fetching education details: ${status}`);

          let errorMessage;

          switch (status) {
            case 401:
              toast.error("Your session has expired. Please sign in again.");
              break;
            case 403:
              toast.error(
                "You don't have permission to access your education details."
              );
              break;
            case 404:
              toast.error("Education records not found.");
              // Continue with empty data
              setLoading(false);
              setEducations([]);
              setIsAdding(true);
              return;
            case 429:
              toast.error(
                "Too many requests. Please wait a moment and try again."
              );
              break;
            case 500:
              toast.error(
                "Server error while loading your education details. Please try again."
              );
              break;
            case 502:
            case 503:
            case 504:
              toast.error(
                "Service temporarily unavailable. Please try again in a few minutes."
              );
              break;
            default:
              toast.error(
                "Failed to load your education details. Please try again."
              );
          }
          setLoading(false);
          return;
        }

        const result = await response.json();

        // Check if result has the expected structure
        if (!result || !result.data || !Array.isArray(result.data)) {
          console.error("Invalid education data format:", result);
          toast.error(
            "Received invalid education data. Please refresh the page."
          );
          setLoading(false);
          return;
        }

        setLoading(false);
        setEducations(
          result.data.map((education: any) => ({
            id: education.id,
            school: {
              id: education.highschool?.id || null,
              name: education.highschool?.name || "Unknown School",
            },
            graduationYear: String(education.graduation_year || ""),
            gpa: education.cgpa !== null ? Number(education.cgpa) : null,
            currentlyStudying: education.currently_studying || false,
            act: education.act !== null ? Number(education.act) : null,
            sat: education.sat !== null ? Number(education.sat) : null,
          }))
        );

        // If no educations, open the form directly
        if (result.data.length === 0) {
          setIsAdding(true);
        }
      } catch (error: any) {
        console.error("Unexpected error fetching education details:", error);

        // Check if it's a network error
        if (error instanceof TypeError && error.message.includes("fetch")) {
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
        } else {
          toast.error(
            "An unexpected error occurred while loading your education details. Please try again."
          );
        }

        setLoading(false);
      }
    };

    const fetchHighschools = async () => {
      try {
        let response;

        try {
          response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/high-schools/`,
            {
              method: "GET",
            }
          );
        } catch (fetchError) {
          console.error("Network error fetching highschools:", fetchError);
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
          setSchools([]);
          return;
        }

        if (!response.ok) {
          const status = response.status;
          console.error(`HTTP error fetching highschools: ${status}`);

          let errorMessage;

          switch (status) {
            case 401:
              toast.error("Your session has expired. Please sign in again.");
              break;
            case 403:
              toast.error(
                "You don't have permission to access the schools list."
              );
              break;
            case 404:
              toast.error("School list not found. Please contact support.");
              break;
            case 429:
              toast.error(
                "Too many requests. Please wait a moment and try again."
              );
              break;
            case 500:
              toast.error(
                "Server error while loading schools. Please try again."
              );
              break;
            case 502:
            case 503:
            case 504:
              toast.error(
                "Service temporarily unavailable. Please try again in a few minutes."
              );
              break;
            default:
              toast.error("Failed to load schools list. Please try again.");
          }

          setSchools([]);
          return;
        }

        const result = await response.json();

        // Check if result has the expected structure
        if (!Array.isArray(result)) {
          console.error("Invalid highschools data format:", result);
          toast.error(
            "Received invalid schools data. Please refresh the page."
          );
          setSchools([]);
          return;
        }

        setSchools(result);
      } catch (error: any) {
        console.error("Unexpected error fetching highschools:", error);

        // Check if it's a network error
        if (error instanceof TypeError && error.message.includes("fetch")) {
          toast.error(
            "Unable to connect to the server. Please check your internet connection and try again."
          );
        } else {
          toast.error(
            "An unexpected error occurred while loading schools. Please try again."
          );
        }

        setSchools([]);
      }
    };

    fetchEducations();
    fetchHighschools();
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
        // Set to null if empty
        setFormData((prev) => ({
          ...prev,
          [name]: null,
        }));
      } else {
        // Parse and ensure it's a valid number
        const parsedValue = parseFloat(value);

        // Handle NaN case (invalid number input)
        if (isNaN(parsedValue)) {
          setFormData((prev) => ({
            ...prev,
            [name]: null,
          }));
        } else {
          // Handle GPA separately with fixed decimals
          if (name === "gpa") {
            let clampedValue = parsedValue > 4 ? 4 : parsedValue;
            clampedValue = parseFloat(clampedValue.toFixed(2)); // Keep 2 decimal places

            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));

            setErrors((prev) => ({
              ...prev,
              act: "",
            }));
          } else if (name === "act") {
            const clampedValue = parsedValue > 36 ? 36 : parsedValue;
            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));

            setErrors((prev) => ({
              ...prev,
              act: "",
            }));
          } else if (name === "sat") {
            const clampedValue = parsedValue > 1600 ? 1600 : parsedValue;

            setFormData((prev) => ({
              ...prev,
              [name]: clampedValue,
            }));

            setErrors((prev) => ({
              ...prev,
              sat: "",
            }));
          }
          // Handle other fields (act, sat) normally
          else {
            setFormData((prev) => ({
              ...prev,
              [name]: parsedValue,
            }));
          }
        }
      }
    }
    // Handle other fields normally
    else {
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
    if (!schoolName) {
      return;
    }
    setFormData((prev) => ({ ...prev, school: null }));
    setIsCreatingSchool(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/high-schools/?name=` +
        schoolName,
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Something went wrong while adding a new school. Please try again later."
        );
      }



      const newSchool: School = await response.json();
      toast.success("New school added successfully");
      setSchools((prevSchools) => [...prevSchools, newSchool]);
      setFormData((prev) => ({ ...prev, school: newSchool }));
    } catch (error: any) {
      console.error("Error creating new school:", error);
      toast.error(error.message || "Failed to create new school");
      // Reset the school selection if there's an error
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
    setLoading(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete education");
      }

      setEducations((prev) => prev.filter((edu) => edu.id !== id));
      setLoading(false);
      toast.success("Education deleted successfully");
    } catch (error: any) {
      console.error("Error deleting education:", error);
      toast.error(error.message || "Failed to delete education");
    }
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
    setIsFormModified(false); // Reset modification state
  };

  const handleGraduationYearChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    // Always allow the input to be set without restriction
    handleChange(e);
  };

  const validateGraduationYear = () => {
    // If currently studying, don't validate graduation year
    if (formData.currentlyStudying && !formData.graduationYear) {
      setErrors((prevErrors) => ({
        ...prevErrors,
        graduationYear: "",
      }));
      return true;
    }

    // If graduation year is empty and currently studying, it's valid
    if (formData.currentlyStudying && formData.graduationYear === "") {
      return true;
    }

    const graduationYear = parseInt(formData.graduationYear, 10);
    const birthYear = new Date(userData.date_of_birth).getFullYear() + 10;
    const currentYear = new Date().getFullYear() + 5;
    // Validate if graduation year is after birth year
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

    setLoading(true);

    try {
      const educationData = {
        highschool_id: formData.school?.id,
        graduation_year:
          formData.currentlyStudying && !formData.graduationYear
            ? null
            : formData.graduationYear,
        cgpa: formData.gpa,
        currently_studying: formData.currentlyStudying,
        act: formData.act,
        sat: formData.sat,
      };

      let response;
      if (editingId) {
        response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/${editingId}`,
          {
            method: "PUT",
            body: JSON.stringify(educationData),
          }
        );
      } else {
        response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/`,
          {
            method: "POST",
            body: JSON.stringify(educationData),
          }
        );
      }
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message ||
          `Failed to ${editingId ? "update" : "save"} education details`
        );
      }

      toast.success(
        `Education details ${editingId ? "updated" : "saved"} successfully`
      );

      // Invalidate the query to refetch preferences
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations-poll"] });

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
        setEducations((prev) => [
          ...prev,
          {
            ...validatedEducation,
            id: result.id,
          },
        ]);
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
      // Log the updated educations state
      console.log("Updated educations:", educations);
    } catch (error: any) {
      console.error("Error:", error);
      toast.error(error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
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

  useEffect(() => {
    console.log("Educations state updated:", educations);
  }, [educations]);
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
                          <div className="p-3 sm:p-4 bg-main/10 rounded-lg flex items-center justify-center">
                            <GraduationCap className="size-6 sm:size-7 text-primary" />
                          </div>
                          <h3 className="font-semibold text-sm sm:text-base md:text-lg">
                            {education.school.name}
                          </h3>
                        </div>

                        {/* Mobile action buttons */}
                        <div className="flex gap-1 sm:hidden">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(education)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          {educations.length !== 1 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleConfirmDelete(education.id)}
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
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    {educations.length !== 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleConfirmDelete(education.id)}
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
                      label: school.name,
                      ...school, // Pass the entire school object
                    }))}
                    onChange={(newValue: any) => {
                      // Extract the full school object from the selected option
                      const selectedSchool = newValue
                        ? {
                          id: newValue.value,
                          name: newValue.label,
                          city: newValue.city,
                          state: newValue.state,
                          website: newValue.website,
                        }
                        : null;
                      handleSchoolChange(selectedSchool);
                    }}
                    onCreateOption={handleCreateSchool}
                    value={
                      formData.school
                        ? {
                          value: formData.school.id,
                          label: formData.school.name,
                        }
                        : null
                    }
                    unstyled
                    classNames={{
                      control: ({ isFocused }) =>
                        cn(
                          "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs transition-colors",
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
                  {/* <div>
                <Label htmlFor="startDate">Start Date</Label>
                <DatePicker
                  // endYear={new Date().getFullYear() + 1}
                  selectedDate={
                    formData.startDate
                      ? new Date(formData.startDate)
                      : undefined
                  }
                  setDateFn={(date) => handleDateChange(date, "startDate")}
                />
                {errors.startDate && (
                  <p className="text-sm text-destructive mt-1">
                    {errors.startDate}
                  </p>
                )}
              </div> */}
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
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAdd}
                    className={
                      isFormModified && !loading
                        ? "bg-primary hover:bg-[#1939B7]/90 text-white! rounded-full"
                        : "bg-gray-300 text-gray-500 cursor-not-allowed rounded-full"
                    }
                    disabled={!isFormModified || loading}
                  >
                    {loading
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
