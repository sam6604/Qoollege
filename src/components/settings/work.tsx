"use client";
import { useState, useEffect, useTransition } from "react";
import React from "react";
import { Plus, Edit, X, BriefcaseBusiness } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import toast from "react-hot-toast";
import { type WorkData, workSchema } from "@/types/onboarding";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getWorkExperiences,
  createWorkExperience,
  updateWorkExperience,
  deleteWorkExperience,
} from "@/lib/actions/work";

interface WorkProps {
  userData: any; // User data from server
}

export default function Work({ userData }: WorkProps) {
  const [works, setWorks] = useState<WorkData["works"]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isLoading, setIsLoading] = useState(true);
  const [formData, setFormData] = useState({
    job_title: "",
    employer: "",
    job_description: "",
    currently_working: false,
    years_of_experience: "",
  });
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [workToDelete, setWorkToDelete] = useState<string | null>(null);

  // Add state to track form validity
  const [isFormValid, setIsFormValid] = useState(false);
  // Add state to track original form data when editing
  const [originalFormData, setOriginalFormData] = useState({
    job_title: "",
    employer: "",
    job_description: "",
    currently_working: false,
    years_of_experience: "",
  });
  // Add state to track if form data has been modified when editing
  const [isFormModified, setIsFormModified] = useState(false);

  // Fetch all work experiences
  useEffect(() => {
    const fetchWorkExperience = async () => {
      setIsLoading(true);
      try {
        const result = await getWorkExperiences();

        if (!result.success) {
          toast.error(
            "error" in result
              ? result.error
              : "Failed to fetch work experiences"
          );
          return;
        }

        if ("data" in result) {
          setWorks(
            result.data.map((work: any) => ({
              id: work.id,
              job_title: work.job_title,
              employer: work.employer,
              job_description: work.job_description,
              currently_working: work.currently_working,
              years_of_experience: work.years_of_experience || "",
            }))
          );
        }
      } catch (error: any) {
        console.error("Error fetching work experiences:", error);
        toast.error("Failed to load work experiences");
      } finally {
        setIsLoading(false);
      }
    };

    fetchWorkExperience();
  }, []);

  // Add useEffect to check form validity whenever form data changes
  useEffect(() => {
    // Check if required fields are filled
    const requiredFields = ["job_title", "employer", "job_description"];

    const allRequiredFieldsFilled = requiredFields.every(
      (field) =>
        formData[field as keyof typeof formData] &&
        formData[field as keyof typeof formData].toString().trim() !== ""
    );

    // Update form validity state
    setIsFormValid(allRequiredFieldsFilled);

    // Check if form data has been modified from original values when editing
    if (editingId) {
      // Compare current form data with original form data
      const isModified =
        formData.job_title !== originalFormData.job_title ||
        formData.employer !== originalFormData.employer ||
        formData.job_description !== originalFormData.job_description ||
        formData.currently_working !== originalFormData.currently_working ||
        formData.years_of_experience !== originalFormData.years_of_experience;

      setIsFormModified(isModified);
    }
  }, [formData, editingId, originalFormData]);

  const validateForm = () => {
    try {
      const singleWork = workSchema.shape.works.element.parse({
        id: editingId || crypto.randomUUID(),
        ...formData,
      });
      setErrors({});
      return singleWork;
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

  const handleDelete = async (id: string) => {
    startTransition(async () => {
      try {
        const result = await deleteWorkExperience(id);

        if (!result.success) {
          toast.error(
            "error" in result
              ? result.error
              : "Failed to delete work experience"
          );
          return;
        }

        setWorks(works.filter((work) => work.id !== id));
        toast.success("Work experience deleted successfully");
      } catch (error: any) {
        console.error("Error deleting work experience:", error);
        toast.error("Failed to delete work experience");
      }
    });
  };

  // Handle input changes
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });

    if (errors[e.target.name]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
    }
  };

  // Handle add/update work
  const handleSave = async () => {
    const validatedWork = validateForm();
    if (!validatedWork) {
      toast.error("Please fill in all required fields correctly");
      return;
    }

    startTransition(async () => {
      try {
        const workData = {
          jobTitle: formData.job_title,
          employer: formData.employer,
          jobDescription: formData.job_description,
          currentlyWorking: formData.currently_working,
          yearsOfExperience: formData.years_of_experience,
        };

        let result;
        if (editingId) {
          result = await updateWorkExperience({
            id: editingId,
            ...workData,
          });
        } else {
          result = await createWorkExperience(workData);
        }

        if (!result.success) {
          toast.error(
            "error" in result
              ? result.error
              : `Failed to ${editingId ? "update" : "save"} work experience`
          );
          return;
        }

        if ("data" in result) {
          toast.success(
            `Work experience ${editingId ? "updated" : "added"} successfully`
          );

          setWorks((prevWorks) => {
            if (editingId) {
              return prevWorks.map((work) =>
                work.id === editingId
                  ? {
                      id: work.id,
                      job_title: result.data.job_title,
                      employer: result.data.employer,
                      job_description: result.data.job_description,
                      currently_working: result.data.currently_working,
                      years_of_experience: result.data.years_of_experience,
                    }
                  : work
              );
            } else {
              return [
                ...prevWorks,
                {
                  id: result.data.id,
                  job_title: result.data.job_title,
                  employer: result.data.employer,
                  job_description: result.data.job_description,
                  currently_working: result.data.currently_working,
                  years_of_experience: result.data.years_of_experience,
                },
              ];
            }
          });
        }

        setIsAdding(false);
        setEditingId(null);
        setFormData({
          job_title: "",
          employer: "",
          job_description: "",
          currently_working: false,
          years_of_experience: "",
        });
      } catch (error: any) {
        console.error("Error saving work experience:", error);
        toast.error("Failed to save work experience");
      }
    });
  };

  const handleCheckboxChange = (checked: boolean) => {
    setFormData({
      ...formData,
      currently_working: checked,
    });
  };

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

  // Work skeleton
  const WorkSkeleton = () => (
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

  // Handle edit work
  const handleEdit = (work: any) => {
    setEditingId(work.id);
    setIsAdding(true);

    // Create the form data object with the work details
    const newFormData = {
      job_title: work.job_title,
      employer: work.employer,
      job_description: work.job_description,
      currently_working: work.currently_working,
      years_of_experience: work.years_of_experience,
    };

    // Set form data with the work details
    setFormData(newFormData);

    // Store the original form data for comparison
    setOriginalFormData(newFormData);

    // Reset the form modified state
    setIsFormModified(false);

    setErrors({});
  };

  return (
    <>
      {isLoading ? (
        <WorkSkeleton />
      ) : (
        <>
          <div className="space-y-6 mt-8">
            {/* Display Work Experiences */}
            {works.length > 0 && !editingId && (
              <div className="space-y-4">
                {works.map((work) => (
                  <div
                    key={work.id}
                    className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-xs"
                  >
                    <div className="flex items-start gap-4">
                      <div className="p-4 bg-primary/10 rounded-lg flex items-center">
                        <BriefcaseBusiness className="size-7 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">
                          {work.job_title} at {work.employer}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {work.years_of_experience
                            ? `${work.years_of_experience} of experience`
                            : "No experience"}
                        </p>
                        <p className="text-sm">{work.job_description}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(work)}
                        disabled={isPending}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleConfirmDelete(work.id)}
                        disabled={isPending}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add/Edit Work Form */}
            {isAdding && (
              <div className="space-y-4 p-6 rounded-lg border">
                <div>
                  <Label htmlFor="job_title">
                    Job Title <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="job_title"
                    name="job_title"
                    value={formData.job_title}
                    onChange={handleChange}
                    placeholder="Enter Job Title"
                  />
                  {errors.job_title && (
                    <p className="text-sm text-destructive mt-1">
                      {errors.job_title}
                    </p>
                  )}
                </div>
                <div>
                  <Label htmlFor="employer">
                    Employer <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="employer"
                    name="employer"
                    value={formData.employer}
                    onChange={handleChange}
                    placeholder="Enter Employer"
                  />
                  {errors.employer && (
                    <p className="text-sm text-destructive mt-1">
                      {errors.employer}
                    </p>
                  )}
                </div>
                {/* Years of Experience Field */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="years_of_experience">
                      Years of Experience
                    </Label>
                    <Select
                      value={formData.years_of_experience}
                      onValueChange={(value) => {
                        setFormData({
                          ...formData,
                          years_of_experience: value,
                        });
                        if (errors.years_of_experience) {
                          setErrors((prev) => ({
                            ...prev,
                            years_of_experience: "",
                          }));
                        }
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select years of experience" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="< 1 year">{"< 1 year"}</SelectItem>
                        <SelectItem value="1 year">1 year</SelectItem>
                        <SelectItem value="2 years">2 years</SelectItem>
                        <SelectItem value="3 years">3 years</SelectItem>
                        <SelectItem value="4 years">4 years</SelectItem>
                        <SelectItem value="5 years">5 years</SelectItem>
                        <SelectItem value="> 5 years">{"> 5 years"}</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.years_of_experience && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.years_of_experience}
                      </p>
                    )}
                  </div>
                </div>

                {/* Currently Working Checkbox */}
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="currently_working"
                    checked={formData.currently_working}
                    onCheckedChange={handleCheckboxChange}
                  />
                  <Label
                    htmlFor="currently_working"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    Currently Working
                  </Label>
                </div>
                <div>
                  <Label htmlFor="job_description">
                    Job Description <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="job_description"
                    name="job_description"
                    value={formData.job_description}
                    onChange={handleChange}
                    rows={4}
                  />
                  {errors.job_description && (
                    <p className="text-sm text-destructive mt-1">
                      {errors.job_description}
                    </p>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    className="rounded-full"
                    variant="outline"
                    onClick={() => {
                      setIsAdding(false);
                      setEditingId(null);
                      setFormData({
                        job_title: "",
                        employer: "",
                        job_description: "",
                        currently_working: false,
                        years_of_experience: "",
                      });
                    }}
                    disabled={isPending}
                  >
                    Cancel
                  </Button>

                  <Button
                    className={
                      !isPending &&
                      isFormValid &&
                      (!editingId || isFormModified)
                        ? ""
                        : "bg-muted text-muted-foreground cursor-not-allowed"
                    }
                    onClick={handleSave}
                    disabled={
                      isPending ||
                      !isFormValid ||
                      (Boolean(editingId) && !isFormModified)
                    }
                  >
                    {isPending
                      ? editingId
                        ? "Updating..."
                        : "Adding..."
                      : editingId
                        ? "Update Work"
                        : "Submit Work"}
                  </Button>
                </div>
              </div>
            )}

            {!isAdding && works.length < 3 && (
              <Button
                variant="outline"
                className="w-full rounded-full"
                onClick={() => setIsAdding(true)}
                disabled={isPending}
              >
                <Plus className="mr-2 h-4 w-4" /> Add{" "}
                {works.length > 0 ? "Another " : ""}Work
              </Button>
            )}
          </div>
          <ConfirmationDialog
            isOpen={confirmDialogOpen}
            onClose={() => setConfirmDialogOpen(false)}
            onConfirm={confirmDelete}
            title="Delete Work Experience"
            description="Are you sure you want to delete this work experience? This action cannot be undone."
            confirmText="Delete"
            cancelText="Cancel"
          />
        </>
      )}
    </>
  );
}
