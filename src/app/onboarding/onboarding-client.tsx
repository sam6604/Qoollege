"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import ONBOARDING_STEPS, {
  basicInfo,
  education,
  resume,
  work,
  interests,
  extraActivities,
} from "@/constants/onboarding-constants";
import { OnboardingSidebar } from "@/components/layout/onboarding-sidebar";
import { Header } from "@/components/ui/sidebar";
import Link from "next/link";
// import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import AccountTooltip from "@/components/ui/account-tooltip";
// import SelectRole from "./steps/select-role"
import BasicInfo from "./steps/basic-info";
import Education from "./steps/education";
import Resume from "./steps/resume";
import Work from "./steps/work";
import type { Session } from "next-auth";
import type { ResumeData } from "@/types/onboarding";
import toast from "react-hot-toast";
import { EducationData } from "@/types/onboarding";
import { Suspense } from "react";

interface BasicInfo {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  phoneNumber: string;
  email: string;
  parentEmail: string;
  aboutMe: string;
}

interface OnboardingClientProps {
  user: Session["user"];
  basicInfo?: BasicInfo;
}

interface StepData {
  role?: {
    id: string;
    image: string;
    name: string;
  };
  firstName?: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: string;
  phoneNumber?: string;
  email?: string;
  parentEmail?: string;
  aboutMe?: string;
  educations?: EducationData["educations"];
  resume?: ResumeData["resume"];
  [key: string]: any;
}

const api = {
  saveStepData: async (
    step: string,
    data: StepData
  ): Promise<{ success: boolean }> => {
    // await new Promise((resolve) => setTimeout(resolve, 1000))
    // console.log(`Saving data for step ${step}:`, data)

    return { success: true };
  },
  loadStepData: async (step: string): Promise<StepData> => {
    // await new Promise((resolve) => setTimeout(resolve, 1000))
    // console.log(`Loading data for step ${step}`)
    return {}; // Return empty object as mock data
  },
};

export default function OnboardingClientWrapper({
  user,
}: OnboardingClientProps) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OnboardingClient user={user} />
    </Suspense>
  );
}

function OnboardingClient({ user }: OnboardingClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [completedSteps, setCompletedSteps] = useState<string[]>([]);

  const currentStep = (() => {
    const step = searchParams.get("step");
    if (step && ONBOARDING_STEPS.some((s) => s.value === step)) {
      const stepIndex = ONBOARDING_STEPS.findIndex((s) => s.value === step);
      if (stepIndex <= completedSteps.length) {
        return step;
      }
    }
    return "education";
    // return basicInfo;
    // return "work"
  })();

  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", currentStep);
    router.replace(`${url.pathname}${url.search}`);
  }, [currentStep, router]);

  const { data: stepData, isLoading: isLoadingData } = useQuery({
    queryKey: ["onboarding", currentStep],
    queryFn: () => api.loadStepData(currentStep),
    enabled: !!currentStep,
  });

  const saveMutation = useMutation({
    mutationFn: (data: StepData) => api.saveStepData(currentStep, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["onboarding", currentStep] });
    },
  });

  const handleStepComplete = async (data: StepData) => {
    // console.log("Step completed with data:", data)
    try {
      await saveMutation.mutateAsync(data);
      setCompletedSteps((prev) => {
        if (!prev.includes(currentStep)) {
          return [...prev, currentStep];
        }
        return prev;
      });
      const currentIndex = ONBOARDING_STEPS.findIndex(
        (s) => s.value === currentStep
      );
      if (currentIndex < ONBOARDING_STEPS.length - 1) {
        const nextStep = ONBOARDING_STEPS[currentIndex + 1].value;
        const url = new URL(window.location.href);
        url.searchParams.set("step", nextStep);
        router.push(`${url.pathname}${url.search}`);
      }
    } catch (error) {
      console.error("Error saving step data:", error);
      toast.error("Failed to save data. Please try again.");
    }
  };

  const handleBack = () => {
    const currentIndex = ONBOARDING_STEPS.findIndex(
      (s) => s.value === currentStep
    );
    if (currentIndex > 0) {
      const prevStep = ONBOARDING_STEPS[currentIndex - 1].value;
      const url = new URL(window.location.href);
      url.searchParams.set("step", prevStep);
      router.push(`${url.pathname}${url.search}`);
    }
  };

  const renderStep = () => {
    const props = {
      onComplete: handleStepComplete,
      onBack: handleBack,
      data: stepData,
      isLoading: saveMutation.isPending || isLoadingData,
    };

    switch (currentStep) {
      // case selectRole:
      //   return <SelectRole {...props} data={{ role: stepData?.role }} />
      case basicInfo:
        return <BasicInfo {...props} data={stepData || {}} />;
      case resume:
        return <Resume {...props} data={{ resume: stepData?.resume }} />;
      case education:
        return (
          <Education
            {...props}
            data={{ educations: stepData?.educations || [] }}
          />
        );
      // Add other cases for remaining steps
      case work:
        return <Work {...props} />;
      default:
        return <p>Something went wrong.</p>;
    }
  };

  return (
    <div className="w-full min-h-screen flex items-start">
      <OnboardingSidebar
        currentStep={currentStep}
        completedSteps={completedSteps}
      />
      <div className="h-full w-full">
        {/* header */}
        {/* <div className="flex justify-between items-center px-4 py-4 fixed top-0 w-fit bg-white ">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="bg-main/5"  />
          </div>
          <AccountTooltip user={user}>
          <DropdownMenuItem className="cursor-pointer" asChild>
            <form action={logout} className="w-full">
              <button type="submit" className="w-full text-left">
                Log out
              </button>
            </form>
          </DropdownMenuItem>
          </AccountTooltip>
        </div> */}
        <Header user={user} onboarding={true} />
        {/* body / step */}
        <div className="overflow-auto mx-auto flex items-center w-11/12 mt-24">
          {renderStep()}
        </div>
        {/* bottom */}
        <div className="flex items-center justify-end mx-auto gap-4 text-black/50 text-xs md:text-sm py-4 w-11/12">
          <Link
            className=""
            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/privacy-policy"}
          >
            Privacy Policy
          </Link>

          <Link
            className=""
            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/terms-conditions"}
          >
            Terms & Conditions
          </Link>
        </div>
      </div>
    </div>
  );
}
