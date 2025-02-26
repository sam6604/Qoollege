"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Plus, GraduationCap, X } from "lucide-react"
import { format } from "date-fns"
import toast from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
// import CreatableSelect from "@/components/ui/creatable-select"
import OnboardingCard from "@/components/onboarding/card"
import { type EducationData, educationSchema } from "@/types/onboarding"
import { fetchWithAuth } from "@/lib/api"

interface EducationProps {
  onComplete: (data: EducationData) => void
  onBack: () => void
  data: EducationData
  isLoading: boolean
}

interface School {
  value: string
  label: string
}

export default function Education({ onComplete, onBack, data, isLoading }: EducationProps) {
  const [educations, setEducations] = useState<EducationData["educations"]>([])
  const [isAdding, setIsAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [schools, setSchools] = useState<School[]>([])
  const [formData, setFormData] = useState<{
    school: School | null
    startDate: string
    graduationYear: string
    gpa: string
  }>({
    school: null,
    startDate: "",
    graduationYear: "",
    gpa: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchEducations = async () => {
      try {
        const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/?skip=0&limit=100`, {
          method: "GET",
        })

        if (!response.ok) {
          throw new Error("Failed to fetch education details")
        }

        const result = await response.json()
        setEducations(Array.isArray(result.data) ? result.data : [])

        // If no educations, open the form directly
        if (result.data.length === 0) {
          setIsAdding(true)
        }
      } catch (error: any) {
        console.error("Error fetching education details:", error)
        toast.error(error.message || "Something went wrong while fetching education details")
      }
    }

    const fetchHighschools = async () => {
      try {
        const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/highschools/`, {
          method: "GET",
        })

        if (!response.ok) {
          throw new Error("Failed to fetch highschools")
        }

        const result = await response.json()
        setSchools(
          Array.isArray(result)
            ? result.map((school: { id: string; name: string }) => ({ value: school.id, label: school.name }))
            : [],
        ) // Ensure schools is always an array
      } catch (error: any) {
        console.error("Error fetching highschools:", error)
        toast.error(error.message || "Something went wrong while fetching highschools")
        setSchools([]) // Set to empty array if there's an error
      }
    }

    fetchEducations()
    fetchHighschools()
  }, [])

  const validateForm = () => {
    try {
      const singleEducation = educationSchema.shape.educations.element.parse({
        id: editingId || crypto.randomUUID(),
        ...formData,
        school: formData.school?.label || "",
      })
      setErrors({})
      return singleEducation
    } catch (error: any) {
      const newErrors: Record<string, string> = {}
      if (error.errors) {
        error.errors.forEach((err: any) => {
          const field = err.path[err.path.length - 1]
          newErrors[field] = err.message
        })
      }
      setErrors(newErrors)
      return null
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }))

    if (errors[e.target.name]) {
      setErrors((prev) => ({ ...prev, [e.target.name]: "" }))
    }
  }

  const handleDateChange = (date: Date | undefined) => {
    setFormData((prev) => ({
      ...prev,
      startDate: date ? date.toISOString().split("T")[0] : "",
    }))
    if (errors.startDate) {
      setErrors((prev) => ({ ...prev, startDate: "" }))
    }
  }

  const handleCreateSchool = async (inputValue: string): Promise<School> => {
    try {
      const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/highschools/`, {
        method: "POST",
        body: JSON.stringify({ name: inputValue }),
      })

      if (!response.ok) {
        throw new Error("Failed to create new school")
      }

      const newSchool: { id: string; name: string } = await response.json()
      const newSchoolOption: School = { value: newSchool.id, label: newSchool.name }
      setSchools((prevSchools) => [...prevSchools, newSchoolOption])
      return newSchoolOption
    } catch (error: any) {
      console.error("Error creating new school:", error)
      toast.error(error.message || "Failed to create new school")
      throw error
    }
  }

  const handleSchoolChange = (selectedOption: School | null) => {
    setFormData((prev) => ({ ...prev, school: selectedOption }))
    if (errors.school) {
      setErrors((prev) => ({ ...prev, school: "" }))
    }
  }

  const handleAdd = async () => {
    const validatedEducation = validateForm()
    if (!validatedEducation) {
      toast.error("Please fill in all required fields correctly")
      return
    }

    setLoading(true)

    try {
      const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/`, {
        method: "POST",
        body: JSON.stringify({
          school: formData.school?.value,
          start_date: formData.startDate,
          graduation_year: formData.graduationYear,
          gpa: Number.parseFloat(formData.gpa) || 0,
        }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || "Failed to save education details")
      }

      toast.success("Education details saved successfully")

      setEducations((prev) => [...prev, validatedEducation])
      setIsAdding(false)
      setEditingId(null)
      setFormData({
        school: null,
        startDate: "",
        graduationYear: "",
        gpa: "",
      })
    } catch (error: any) {
      console.error("Error:", error)
      toast.error(error.message || "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/educations/${id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to delete education")
      }

      setEducations((prev) => prev.filter((edu) => edu.id !== id))
      toast.success("Education deleted successfully")
    } catch (error: any) {
      console.error("Error deleting education:", error)
      toast.error(error.message || "Failed to delete education")
    }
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
      subHeading="Tell us about your high school education."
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
                <h3 className="font-semibold text-lg">{education.school}</h3>
                <div className="grid grid-cols-3 gap-x-12">
                  <div>
                    <p className="font-medium text-sm">Start Date</p>
                    <p className="text-sm text-muted-foreground">
                      {education.startDate ? format(new Date(education.startDate), "MMM yyyy") : "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-sm">Graduation Year</p>
                    <p className="text-sm text-muted-foreground">{education.graduationYear}</p>
                  </div>
                  <div>
                    <p className="font-medium text-sm">GPA</p>
                    <p className="text-sm text-muted-foreground">{education.gpa}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" onClick={() => handleDelete(education.id)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}

        {isAdding ? (
          <div className="space-y-4 p-6 rounded-lg border">
            <div>
              <Label htmlFor="school">High School</Label>
           
              {errors.school && <p className="text-sm text-red-500 mt-1">{errors.school}</p>}
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate">Start Date</Label>
                <DatePicker
                  selectedDate={formData.startDate ? new Date(formData.startDate) : undefined}
                  setDateFn={handleDateChange}
                />
                {errors.startDate && <p className="text-sm text-red-500 mt-1">{errors.startDate}</p>}
              </div>
              <div>
                <Label htmlFor="graduationYear">Graduation Year</Label>
                <Input
                  id="graduationYear"
                  name="graduationYear"
                  value={formData.graduationYear}
                  onChange={handleChange}
                  placeholder="Enter Graduation Year"
                  className={errors.graduationYear ? "border-red-500" : ""}
                />
                {errors.graduationYear && <p className="text-sm text-red-500 mt-1">{errors.graduationYear}</p>}
              </div>
            </div>
            <div>
              <Label htmlFor="gpa">GPA</Label>
              <Input
                id="gpa"
                name="gpa"
                value={formData.gpa}
                onChange={handleChange}
                placeholder="Enter GPA"
                type="number"
                step="0.01"
                min="0"
                max="4"
                className={errors.gpa ? "border-red-500" : ""}
              />
              {errors.gpa && <p className="text-sm text-red-500 mt-1">{errors.gpa}</p>}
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
  )
}

