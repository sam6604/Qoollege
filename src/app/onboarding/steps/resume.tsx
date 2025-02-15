"use client"

import React from "react"
import { Upload } from "lucide-react"
import toast from "react-hot-toast"
import OnboardingCard from "@/components/onboarding/card"
import { type ResumeData, resumeSchema } from "@/types/onboarding"

interface ResumeProps {
  onComplete: (data: ResumeData) => void
  onBack: () => void
  data: Partial<ResumeData>
  isLoading: boolean
}

export default function Resume({ onComplete, onBack, data, isLoading }: ResumeProps) {
  const [dragActive, setDragActive] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0])
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0])
    }
  }

  const handleFile = (file: File) => {
    try {
      const validatedData = resumeSchema.parse({
        resume: {
          file,
          name: file.name,
        },
      })
      setSelectedFile(file)
      toast.success("File uploaded successfully")
    } catch (error: any) {
      toast.error(error.errors?.[0]?.message || "Invalid file")
    }
  }

  const handleNext = () => {
    if (!selectedFile) {
      toast.error("Please upload a resume")
      return
    }

    try {
      const validatedData = resumeSchema.parse({
        resume: {
          file: selectedFile,
          name: selectedFile.name,
        },
      })
      onComplete(validatedData)
    } catch (error: any) {
      toast.error(error.errors?.[0]?.message || "Invalid file")
    }
  }

  return (
    <OnboardingCard
      heading="Upload Resume"
      subHeading="Drag and drop your resume here or click on the tab."
      onNext={handleNext}
      onBack={onBack}
      isLoading={isLoading}
    >
      <div className="mt-8">
        <div
          className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-12 transition-colors ${
            dragActive ? "border-primary bg-primary/10" : "border-muted-foreground/25"
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            className="absolute h-full w-full cursor-pointer opacity-0"
            onChange={handleChange}
            accept=".pdf,.docx,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png"
          />
          <div className="flex flex-col items-center justify-center text-center">
            <Upload className="h-10 w-10 text-primary" />
            <p className="mt-4 text-sm text-muted-foreground">
              {selectedFile ? (
                <span className="font-medium text-primary">{selectedFile.name}</span>
              ) : (
                "Drag or Click to upload"
              )}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Only image, pdf or docx files are supported. The max file size should be 3mb.
            </p>
          </div>
        </div>
      </div>
    </OnboardingCard>
  )
}

