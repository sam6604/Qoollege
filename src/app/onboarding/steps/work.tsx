"use client";
import { useState, useEffect } from "react";
import React from "react";
import { Plus, Pencil, Trash, Edit, X, BriefcaseBusiness } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { getYear } from "date-fns";
import { Textarea } from "@/components/ui/textarea";
import OnboardingCard from "@/components/onboarding/card";
import toast from "react-hot-toast";
import { fetchWithAuth } from "@/lib/api";
import { type WorkData, workSchema } from "@/types/onboarding";
import Loader from "@/components/ui/loader";
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog"

interface WorkProps {
  onComplete: (data: WorkData) => void;
  onBack: () => void;
  data: WorkData;
  isLoading: boolean;
  dateOfbirth: string;
}

export default function Work({ onComplete,
  onBack,
  data,
  isLoading,
  dateOfbirth
}: WorkProps) {
  const [works, setWorks] = useState<WorkData["works"]>(
    data?.works || []
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    job_title: "",
    employer: "",
    start_date: "",
    end_date: "",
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
    start_date: "",
    end_date: "",
    job_description: "",
    currently_working: false,
    years_of_experience: "",
  });
  // Add state to track if form data has been modified when editing
  const [isFormModified, setIsFormModified] = useState(false);


  // Fetch all work experiences
  useEffect(() => {
    const fetchWorkExperience = async () => {
      setLoading(true);
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/works/?skip=0&limit=100`
        );
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.message || "Failed to fetch work details");

        setWorks(
          result.data.map((work: any) => ({
            id: work.id,
            job_title: work.job_title,
            employer: work.employer,
            job_description: work.job_description,
            start_date: work.start_date,
            end_date: work.end_date,
            currently_working: work.currently_working,
            years_of_experience: work.years_of_experience,
          }))
        );
      } catch (error: any) {
        toast.error(error.message || "Error fetching work experiences");
      } finally {
        setLoading(false);
      }
    };

    fetchWorkExperience();
  }, []);


  // Add useEffect to check form validity whenever form data changes
  useEffect(() => {
    // Check if required fields are filled
    const requiredFields = ["job_title", "employer", "start_date", "job_description"]

    // Add end_date to required fields if not currently working
    if (!formData.currently_working) {
      requiredFields.push("end_date")
    }

    const allRequiredFieldsFilled = requiredFields.every(
      (field) =>
        formData[field as keyof typeof formData] && formData[field as keyof typeof formData].toString().trim() !== "",
    )

    // Update form validity state
    setIsFormValid(allRequiredFieldsFilled)

    // Check if form data has been modified from original values when editing
    if (editingId) {
      // Compare current form data with original form data
      const isModified =
        formData.job_title !== originalFormData.job_title ||
        formData.employer !== originalFormData.employer ||
        formData.start_date !== originalFormData.start_date ||
        formData.end_date !== originalFormData.end_date ||
        formData.job_description !== originalFormData.job_description ||
        formData.currently_working !== originalFormData.currently_working ||
        formData.years_of_experience !== originalFormData.years_of_experience
      setIsFormModified(isModified)
    }
  }, [formData, editingId, originalFormData])

  const validateForm = () => {
    try {
      const singleWork = workSchema.shape.works.element.parse({
        id: editingId || crypto.randomUUID(),
        ...formData,
        // Set end_date to null if currently working is true and end_date is empty
        end_date:
          formData.currently_working && !formData.end_date
            ? null
            : formData.end_date,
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
    setLoading(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/works/${id}`,
        {
          method: "DELETE",
        }
      );
      if (!response.ok) throw new Error("Failed to delete work");

      setWorks(works.filter((work) => work.id !== id));
      toast.success("Work deleted successfully");
    } catch (error: any) {
      toast.error(error.message || "Error deleting work");
    } finally {
      setLoading(false);
    }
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

  // Handle date changes
  const handleDateChange = (field: "start_date" | "end_date") => (date: Date | undefined) => {
    if (!date) {
      setFormData((prev) => ({
        ...prev,
        [field]: field === "end_date" ? null : "", // Set end_date to null
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [field]: format(date, "yyyy-MM-dd"),
    }));

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };


  const handleSave = async () => {
    const validatedWork = validateForm();
    if (!validatedWork) {
      toast.error("Please fill in all required fields correctly");
      return;
    }
    setLoading(true);
    try {
      const url = editingId
        ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1/works/${editingId}`
        : `${process.env.NEXT_PUBLIC_API_URL}/api/v1/works/`;

      const method = editingId ? "PUT" : "POST";

      // Handle sending end_date as null if currently working
      const payload = {
        ...formData,
        end_date:
          formData.currently_working && !formData.end_date
            ? null
            : formData.end_date,
      };

      const response = await fetchWithAuth(url, {
        method,
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message || "Failed to save work details");

      toast.success(
        editingId ? "Work updated successfully" : "Work added successfully"
      );

      setWorks((prevWorks) => {
        if (editingId) {
          return prevWorks.map((work) =>
            work.id === editingId ? { ...work, ...result } : work
          );
        } else {
          return [...prevWorks, result];
        }
      });

      setIsAdding(false);
      setEditingId(null);
      setFormData({
        job_title: "",
        employer: "",
        start_date: "",
        end_date: "",
        job_description: "",
        currently_working: false,
        years_of_experience: "",
      });
    } catch (error: any) {
      toast.error(error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckboxChange = (checked: boolean) => {
    setFormData({
      ...formData,
      currently_working: checked,
      // Clear end date if currently working
      // ...(checked ? { end_date: "" } : {}),
    })
  }

  const handleNext = () => {
    onComplete({ works: works });
  };

  const handleConfirmDelete = (id: string) => {
    setWorkToDelete(id)
    setConfirmDialogOpen(true)
  }

  const confirmDelete = () => {
    if (workToDelete) {
      handleDelete(workToDelete)
      setWorkToDelete(null)
    }
  }
  // Work skeleton
  const WorkSkeleton = () => (
    <div className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-sm">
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
      start_date: work.start_date,
      end_date: work.end_date || "",
      job_description: work.job_description,
      currently_working: work.currently_working,
      years_of_experience: work.years_of_experience
    }

    // Set form data with the work details
    setFormData(newFormData);

    // Store the original form data for comparison
    setOriginalFormData(newFormData);

    // Reset the form modified state
    setIsFormModified(false);

    setErrors({});
  };

  return (
    <OnboardingCard
      heading="Work Experience (Optional)"
      subHeading="If you have any work experience, feel free to add it for better matching!"
      onNext={handleNext}
      onBack={onBack}
      isLoading={loading}
      nextContent={works.length > 0 ? "Next" : "Skip"}
    >
      {loading ? (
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
                    className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-sm"
                  >

                    <div className="flex items-start gap-4">
                      <div className="p-4 bg-main/10 rounded-lg flex items-center">
                        <BriefcaseBusiness className="size-7 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold">
                          {work.job_title} at {work.employer}
                        </p>
                        <p className="text-sm text-gray-500">
                          {work.start_date
                            ? format(
                              new Date(work.start_date),
                              "MMM dd, yyyy"
                            )
                            : "N/A"} to {work.end_date
                              ? format(
                                new Date(work.end_date),
                                "MMM dd, yyyy"
                              )
                              : "Present"}
                          {/* {work.years_of_experience && ` • ${work.years_of_experience} years of experience`} */}
                        </p>

                        <p className="text-sm">{work.job_description}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => handleEdit(work)}>
                        <Edit className="h-4 w-4" />
                      </Button>

                      <Button variant="ghost" size="icon" onClick={() => handleConfirmDelete(work.id)}>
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
                  <Label htmlFor="job_title">Job Title <span className="text-red-500">*</span></Label>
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
                  <Label htmlFor="employer">Employer <span className="text-red-500">*</span></Label>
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
                {/* comment the start and end dates */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="start_date">Start Date <span className="text-red-500">*</span></Label>
                    <DatePicker
                      selectedDate={
                        formData.start_date ? new Date(formData.start_date) : null
                      }
                      setDateFn={handleDateChange("start_date")}
                      startYear={getYear(new Date(dateOfbirth)) + 14} // Start date +14 years
                      endYear={getYear(new Date()) + 3}
                    />
                    {errors.start_date && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.start_date}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="end_date">End Date
                      {formData.currently_working
                        ? ""
                        : (<span className="text-red-500"> *</span>)
                      }
                    </Label>
                    <DatePicker
                      selectedDate={
                        formData.end_date ? new Date(formData.end_date) : null
                      }
                      setDateFn={handleDateChange("end_date")}
                      startYear={getYear(new Date(dateOfbirth)) + 14} // Start date +14 years
                      endYear={getYear(new Date()) + 3}
                    />
                    {errors.end_date && (
                      <p className="text-sm text-destructive mt-1">
                        {errors.end_date}
                      </p>
                    )}
                  </div>
                </div>
                {/* Years of Experience Field */}
                {/* <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="years_of_experience">Years of Experience <span className="text-red-500">*</span></Label>
                    <Input
                      id="years_of_experience"
                      name="years_of_experience"
                      type="number"
                      min="0"
                      max="50"
                      value={formData.years_of_experience}
                      onChange={handleChange}
                      placeholder="Enter years of experience"
                    />
                    {errors.years_of_experience && (
                      <p className="text-sm text-destructive mt-1">{errors.years_of_experience}</p>
                    )}
                  </div>
                </div> */}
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
                  <Label htmlFor="job_description">Job Description <span className="text-red-500">*</span></Label>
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
                        start_date: "",
                        end_date: "",
                        job_description: "",
                        currently_working: false,
                        years_of_experience: "",
                      });
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    className={
                      (!loading && isFormValid && (!editingId || isFormModified))
                        ? "bg-primary hover:bg-[#1939B7]/90 !text-white rounded-full"
                        : "bg-gray-300 text-gray-500 cursor-not-allowed rounded-full"
                    }
                    onClick={handleSave} disabled={loading || !isFormValid || (Boolean(editingId) && !isFormModified)}>
                    {loading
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
                className="rounded-full w-full"
                onClick={() => setIsAdding(true)}
              >
                <Plus className="mr-2 h-4 w-4" /> Add {works.length > 0 ? "Another " : ""}Work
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

    </OnboardingCard>
  );
}
