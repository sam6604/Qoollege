"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query"
import ONBOARDING_STEPS, { selectRole, basicInfo, education, resume } from "@/constants/onboarding-constants"
import { OnboardingSidebar } from "@/components/layout/onboarding-sidebar"
import Link from "next/link"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import AccountTooltip from "@/components/ui/account-tooltip"
import SelectRole from "./steps/select-role"
import BasicInfo from "./steps/basic-info"
import Education from "./steps/education"
import Resume from "./steps/resume"
import type { Session } from "next-auth"
import type { ResumeData } from "@/types/onboarding"
import toast from "react-hot-toast"

interface OnboardingClientProps {
  user: Session["user"]
}

interface StepData {
  role?: {
    id: string
    image: string
    name: string
  }
  firstName?: string
  lastName?: string
  gender?: string
  dateOfBirth?: string
  phoneNumber?: string
  email?: string
  parentEmail?: string
  aboutMe?: string
  educations?: Education[]
  resume?: ResumeData["resume"]
}

interface Education {
  id: string
  school: string
  degree: string
  fieldOfStudy: string
  startDate: string
  endDate?: string
  cgpa: string
  currentlyStudying: boolean
}

const api = {
  saveStepData: async (step: string, data: StepData): Promise<{ success: boolean }> => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    console.log(`Saving data for step ${step}:`, data)

    // If this is the resume step and we have file data, we would typically
    // upload the file to a storage service here
    if (step === resume && data.resume?.file) {
      // Simulating file upload
      console.log("Uploading file:", data.resume.file.name)
      // In a real implementation, you would:
      // 1. Upload the file to your storage service
      // 2. Get back a URL
      // 3. Save that URL in your database
    }

    return { success: true }
  },
  loadStepData: async (step: string): Promise<StepData> => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    console.log(`Loading data for step ${step}`)
    return {} // Return empty object as mock data
  },
}

export default function OnboardingClient({ user }: OnboardingClientProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()

  const [completedSteps, setCompletedSteps] = useState<string[]>([])

  const currentStep = (() => {
    const step = searchParams.get("step")
    if (step && ONBOARDING_STEPS.some((s) => s.value === step)) {
      const stepIndex = ONBOARDING_STEPS.findIndex((s) => s.value === step)
      if (stepIndex <= completedSteps.length) {
        return step
      }
    }
    return selectRole
  })()

  useEffect(() => {
    const url = new URL(window.location.href)
    url.searchParams.set("step", currentStep)
    router.replace(`${url.pathname}${url.search}`)
  }, [currentStep, router])

  const { data: stepData, isLoading: isLoadingData } = useQuery({
    queryKey: ["onboarding", currentStep],
    queryFn: () => api.loadStepData(currentStep),
    enabled: !!currentStep,
  })

  const saveMutation = useMutation({
    mutationFn: (data: StepData) => api.saveStepData(currentStep, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding", currentStep] })
    },
  })

  const handleStepComplete = async (data: StepData) => {
    console.log("Step completed with data:", data)
    try {
      await saveMutation.mutateAsync(data)
      setCompletedSteps((prev) => {
        if (!prev.includes(currentStep)) {
          return [...prev, currentStep]
        }
        return prev
      })
      const currentIndex = ONBOARDING_STEPS.findIndex((s) => s.value === currentStep)
      if (currentIndex < ONBOARDING_STEPS.length - 1) {
        const nextStep = ONBOARDING_STEPS[currentIndex + 1].value
        const url = new URL(window.location.href)
        url.searchParams.set("step", nextStep)
        router.push(`${url.pathname}${url.search}`)
      }
    } catch (error) {
      console.error("Error saving step data:", error)
      toast.error("Failed to save data. Please try again.")
    }
  }

  const handleBack = () => {
    const currentIndex = ONBOARDING_STEPS.findIndex((s) => s.value === currentStep)
    if (currentIndex > 0) {
      const prevStep = ONBOARDING_STEPS[currentIndex - 1].value
      const url = new URL(window.location.href)
      url.searchParams.set("step", prevStep)
      router.push(`${url.pathname}${url.search}`)
    }
  }

  const renderStep = () => {
    const props = {
      onComplete: handleStepComplete,
      onBack: handleBack,
      data: stepData,
      isLoading: saveMutation.isPending || isLoadingData,
    }

    switch (currentStep) {
      case selectRole:
        return <SelectRole {...props} data={{ role: stepData?.role }} />
      case basicInfo:
        return <BasicInfo {...props} data={stepData || {}} />
      case resume:
        return <Resume {...props} data={{ resume: stepData?.resume }} />
      case education:
        return <Education {...props} data={{ educations: stepData?.educations || [] }} />
      // Add other cases for remaining steps
      default:
        return <p>Step not configured</p>
    }
  }

  return (
    <div className="w-full h-[100vh] flex items-start">
      <OnboardingSidebar currentStep={currentStep} completedSteps={completedSteps} />
      <div className="w-full lg:w-[75%] h-full">
        <div className="h-[10%] flex justify-end items-center p-4">
          <AccountTooltip user={user}>
            <DropdownMenuItem>Logout</DropdownMenuItem>
          </AccountTooltip>
        </div>
        <div className="h-[80%] overflow-auto w-[90%] mx-auto flex items-center">{renderStep()}</div>
        <div className="h-[10%] flex items-center w-[90%] mx-auto gap-4">
          <Link className="text-base text-sidebar-foreground font-medium" href="/">
            Privacy Policy
          </Link>
          <Link className="text-base text-sidebar-foreground font-medium" href="/">
            Terms & Conditions
          </Link>
        </div>
      </div>
    </div>
  )
}

