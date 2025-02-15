"use client";
import { useState, useEffect } from "react";
import React from "react";
import { Plus, GraduationCap, Pencil, X } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import OnboardingCard from "@/components/onboarding/card";
import { EducationData, educationSchema } from "@/types/onboarding";
import toast from "react-hot-toast";

interface EducationProps {
  onComplete: (data: EducationData) => void;
  onBack: () => void;
  data: EducationData;
  isLoading: boolean;
}

export default function Education({ onComplete, onBack, data, isLoading }: EducationProps) {
  const [educations, setEducations] = React.useState<EducationData["educations"]>(data?.educations || []);
  const [isAdding, setIsAdding] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [formData, setFormData] = React.useState({
    school: "",
    degree: "",
    year: "",
    fieldOfStudy: "",
    startDate: "",
    endDate: "",
    cgpa: "",
    currentlyStudying: false,
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(false); // Loading state for API call

  const API_URL = process.env.NEXT_PUBLIC_API_URL + "/api/v1/educations/"; // API endpoint
  const AUTH_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjE3Mzk2OTUzOTQsInN1YiI6IjZlNTkyN2Y2LWU2ZGItNGY0MC04NThjLWUyM2IwYzc4OGJhZSIsImZpcnN0X25hbWUiOm51bGwsImxhc3RfbmFtZSI6bnVsbCwiZW1haWwiOiJhZG1pbkBleGFtcGxlLmNvbSJ9.XI-L-pZfKVRCuuy5cR5WPLWtO39FnTsDvmyzbnHHQRg"; // Replace with a valid token


  useEffect(() => {
    const fetchEducations = async () => {
      try {
        const response = await fetch(`${API_URL}?skip=0&limit=100`, {
          method: "GET",
          headers: {
            "Authorization": `Bearer ${AUTH_TOKEN}`,
            "Accept": "application/json",
          },
        });

        if (!response.ok) {
          throw new Error("Failed to fetch education details");
        }

        const result = await response.json();
        console.log("API Response:", result); // Log the full API response

        setEducations(result.data);
      } catch (error: any) {
        console.error("Error fetching education details:", error);
        toast.error(error.message || "Something went wrong while fetching education details");
      }
    };

    fetchEducations();
    console.log(educations);
  }, []);

  const validateForm = () => {
    try {
      const singleEducation = educationSchema.shape.educations.element.parse({
        id: editingId || crypto.randomUUID(),
        ...formData,
      });
      setErrors({});
      return singleEducation;
    } catch (error: any) {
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));

    if (errors[e.target.name]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: "" }));
    }
  };

  const handleCheckboxChange = (checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      currentlyStudying: checked,
      endDate: checked ? "" : prev.endDate,
    }));
  };

  const handleDateChange = (field: "startDate" | "endDate") => (date: Date | undefined) => {
    setFormData((prev) => ({
      ...prev,
      [field]: date ? date.toISOString().split("T")[0] : "",
    }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const handleAdd = async () => {
    const validatedEducation = validateForm();
    if (!validatedEducation) {
      toast.error("Please fill in all required fields correctly");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${AUTH_TOKEN}`,
          "Accept": "application/json",
        },
        body: JSON.stringify({
          school_college: formData.school,
          degree_title: formData.degree,
          field_of_study: formData.fieldOfStudy,
          start_date: formData.startDate,
          end_date: formData.endDate || null, // Send null if no end date
          cgpa: parseFloat(formData.cgpa) || 0,
          currently_studying: formData.currentlyStudying,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to save education details");
      }

      toast.success("Education details saved successfully");

      setEducations((prev) => [...prev, validatedEducation]);
      setIsAdding(false);
      setEditingId(null);
      setFormData({
        school: "",
        degree: "",
        year: "",
        fieldOfStudy: "",
        startDate: "",
        endDate: "",
        cgpa: "",
        currentlyStudying: false,
      });
    } catch (error: any) {
      console.error("Error:", error);
      toast.error(error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };
  // const handleEdit = (education: EducationData["educations"][0]) => {
  //   setFormData({
  //     ...education,
  //     endDate: education.endDate ? education.endDate : "",
  //   })
  //   setEditingId(education.id)
  //   setIsAdding(true)
  // }

  const handleDelete = (id: string) => {
    setEducations((prev) => prev.filter((edu) => edu.id !== id))
  }

  const handleNext = () => {
    try {
      const validatedData = educationSchema.parse({ educations })
      onComplete(validatedData)
    } catch (error) {
      toast.error("Please add at least one education record")
    }
  }

  return (
    <OnboardingCard
      heading="Education"
      subHeading="Tell us about your qualifications."
      onNext={handleNext}
      onBack={onBack}
      isLoading={isLoading}
    >
      <div className="space-y-6 mt-8">
        {educations.map((education) => (
          <div
            key={education.id}
            className="flex items-start justify-between p-6 rounded-lg border bg-card text-card-foreground shadow-sm"
          >
            <div className="flex gap-4">
              <div className="p-4 bg-main/10 rounded-lg flex items-center">
                <GraduationCap className="size-7 text-primary" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-lg">{education.degree}</h3>
                  {education.currentlyStudying && <Badge variant="success">On-Going</Badge>}
                </div>
                <div className="grid grid-cols-3 gap-x-12">
                  <div>
                    <p className="font-medium text-sm">College/University</p>
                    <p className="text-sm text-muted-foreground">{education.school}</p>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Field of Study</p>
                    <p className="text-sm text-muted-foreground">{education.fieldOfStudy}</p>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Start Date</p>
                    <p className="text-sm text-muted-foreground">{education.startDate ? format(new Date(education.startDate), "d MMMM, yyyy") : "N/A"}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" onClick={() => handleDelete(education.id)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => handleDelete(education.id)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}


        {isAdding ? (
          <div className="space-y-4 p-6 rounded-lg border">
            <div>
              <Label htmlFor="school">School/College</Label>
              <Input
                id="school"
                name="school"
                value={formData.school}
                onChange={handleChange}
                placeholder="Search or Enter School/College"
                className={errors.school ? "border-red-500" : ""}
              />
              {errors.school && <p className="text-sm text-red-500 mt-1">{errors.school}</p>}
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="degree">Degree Title</Label>
                <Input
                  id="degree"
                  name="degree"
                  value={formData.degree}
                  onChange={handleChange}
                  placeholder="Enter Degree Title"
                  className={errors.degree ? "border-red-500" : ""}
                />
                {errors.degree && <p className="text-sm text-red-500 mt-1">{errors.degree}</p>}
              </div>
              <div>
                <Label htmlFor="fieldOfStudy">Field of Study</Label>
                <Input
                  id="fieldOfStudy"
                  name="fieldOfStudy"
                  value={formData.fieldOfStudy}
                  onChange={handleChange}
                  placeholder="Enter Field of Study"
                  className={errors.fieldOfStudy ? "border-red-500" : ""}
                />
                {errors.fieldOfStudy && <p className="text-sm text-red-500 mt-1">{errors.fieldOfStudy}</p>}
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="year">Year</Label>
                <select
                  id="year"
                  name="year"
                  value={formData.year}
                  onChange={handleChange}
                  className="w-full border rounded px-3 py-2"
                >
                  <option value="">Select Year</option>
                  <option value="Freshman">Freshman</option>
                  <option value="Sophomore">Sophomore</option>
                  <option value="Junior">Junior</option>
                  <option value="Senior">Senior</option>
                </select>
              </div>
              <div>
                <Label htmlFor="graduationYear">Graduation Year</Label>
                <Input
                  id="fieldOfStudy"
                  name="fieldOfStudy"
                  value={formData.endDate}
                  onChange={handleChange}
                  placeholder="Enter Graduation Year"
                  className={errors.fieldOfStudy ? "border-red-500" : ""}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="cgpa">GPA</Label>
              <Input
                id="cgpa"
                name="cgpa"
                value={formData.cgpa}
                onChange={handleChange}
                placeholder="Enter GPA"
                type="number"
                step="0.01"
                min="0"
                max="4"
                className={errors.cgpa ? "border-red-500" : ""}
              />
              {errors.cgpa && <p className="text-sm text-red-500 mt-1">{errors.cgpa}</p>}
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="currentlyStudying"
                checked={formData.currentlyStudying}
                onCheckedChange={handleCheckboxChange}
              />
              <Label htmlFor="currentlyStudying">Currently studying in high school?</Label>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setIsAdding(false)
                  setEditingId(null)
                  setErrors({})
                }}
              >
                Cancel
              </Button>
              <Button onClick={handleAdd}>{editingId ? "Update" : "Add"} Education</Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="w-full" onClick={() => setIsAdding(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Education
          </Button>
        )}
      </div>
    </OnboardingCard>
  );
}
