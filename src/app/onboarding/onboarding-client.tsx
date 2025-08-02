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
  major,
  finalize,
} from "@/constants/onboarding-constants";
import { OnboardingSidebar } from "@/components/layout/onboarding-sidebar";
import { Header } from "@/components/ui/sidebar";
import Link from "next/link";
import BasicInfo from "./steps/basic-info";
import Education from "./steps/education";
import Resume from "./steps/resume";
import Work from "./steps/work";
import type { Session } from "next-auth";
import type { ResumeData } from "@/types/onboarding";
import toast from "react-hot-toast";
import type { EducationData } from "@/types/onboarding";
import type { WorkData } from "@/types/onboarding";
import { Suspense } from "react";
import { fetchWithAuth } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import Interest from "./steps/interest";
import Major from "./steps/major";
import ExtraActivities from "./steps/extraActivities";
import type { User } from "@/types/user";
import Congratulations from "./steps/congratulations";
import { useUserStore } from "@/store/userStore";
import Finalize from "./steps/finalize";
import posthog from "posthog-js";

interface OnboardingClientProps {
  user: Session["user"];
  basicDetails?: User;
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
  works?: WorkData["works"];
  [key: string]: any;
}

const api = {
  saveStepData: async (
    step: string,
    data: StepData
  ): Promise<{ success: boolean }> => {
    return { success: true };
  },
  loadStepData: async (step: string): Promise<StepData> => {
    return {};
  },
};

export default function OnboardingClientWrapper({
  user,
  basicDetails,
}: OnboardingClientProps) {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <OnboardingClient user={user} basicDetails={basicDetails} />
    </Suspense>
  );
}

function OnboardingClient({ user, basicDetails }: OnboardingClientProps) {
  const userStore = useUserStore.getState();
  userStore.setUser(basicDetails || null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [visitedSteps, setVisitedSteps] = useState<string[]>([]);
  const [showCongratulations, setShowCongratulations] = useState(false);
  const [currentStep, setCurrentStep] = useState<string>(
    basicDetails?.state || "basic-info"
  );

  useEffect(() => {
    const step = searchParams.get("step");
    if (step && ONBOARDING_STEPS.some((s) => s.value === step)) {
      const stepIndex = ONBOARDING_STEPS.findIndex((s) => s.value === step);
      const currentStateIndex = ONBOARDING_STEPS.findIndex(
        (s) => s.value === currentStep
      );
      if (stepIndex <= currentStateIndex) {
        const url = new URL(window.location.href);
        url.searchParams.set("step", step);
        router.replace(`${url.pathname}${url.search}`);
      } else {
        const url = new URL(window.location.href);
        url.searchParams.set("step", currentStep);
        router.replace(`${url.pathname}${url.search}`);
      }
    }
  }, [currentStep, router, searchParams]);

  useEffect(() => {
    const initializeCompletedSteps = () => {
      const currentStateIndex = ONBOARDING_STEPS.findIndex(
        (step) => step.value === currentStep
      );
      if (currentStateIndex > -1) {
        const completedStepValues = ONBOARDING_STEPS.slice(
          0,
          currentStateIndex + 1
        ).map((step) => step.value);
        setCompletedSteps(completedStepValues);
        setVisitedSteps(completedStepValues);
      }
    };

    initializeCompletedSteps();
  }, [currentStep]);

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

  useEffect(() => {
    if (currentStep === "basic-info") {
      posthog.capture("onboarding-basic-info");
    }
  }, [currentStep]);

  const handleStepComplete = async (data: StepData) => {
    try {
      await saveMutation.mutateAsync(data);
      const currentIndex = ONBOARDING_STEPS.findIndex(
        (s) => s.value === currentStep
      );
      const nextStep = ONBOARDING_STEPS[currentIndex + 1]?.value;

      console.log(nextStep);
      setCompletedSteps((prev) => {
        if (!prev.includes(currentStep)) {
          return [...prev, currentStep];
        }
        return prev;
      });
      setVisitedSteps((prev) => [...prev, currentStep]);

      if (nextStep) {
        try {
          const response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=${nextStep}`,
            { method: "POST" }
          );

          if (!response.ok) {
            throw new Error("Failed to update user state");
          }

          posthog.capture("onboarding", {
            step: nextStep,
          });

          setCurrentStep(nextStep);

          const url = new URL(window.location.href);
          url.searchParams.set("step", nextStep);
          router.push(`${url.pathname}${url.search}`);
        } catch (error) {
          console.error("Error updating user state:", error);
          toast.error("Failed to update user state. Please try again.");
        }
      } else {
        // All steps completed
        try {
          const response = await fetchWithAuth(
            `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=completed`,
            { method: "POST" }
          );

          if (!response.ok) {
            throw new Error("Failed to update user state to completed");
          }

          setShowCongratulations(true);
        } catch (error) {
          console.error("Error updating user state to completed:", error);
          toast.error("Failed to update user state. Please try again.");
        }
      }
    } catch (error) {
      console.error("Error saving step data:", error);
      toast.error("Failed to save data. Please try again.");
    }
  };

  const handleBack = async () => {
    const currentIndex = ONBOARDING_STEPS.findIndex(
      (s) => s.value === currentStep
    );
    if (currentIndex > 0) {
      const prevStep = ONBOARDING_STEPS[currentIndex - 1].value;
      setVisitedSteps((prev) => prev.filter((step) => step !== currentStep));

      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=${prevStep}`,
          { method: "POST" }
        );

        if (!response.ok) {
          throw new Error("Failed to update user state");
        }
        setCurrentStep(prevStep);

        const url = new URL(window.location.href);
        url.searchParams.set("step", prevStep);
        router.push(`${url.pathname}${url.search}`);
      } catch (error) {
        console.error("Error updating user state:", error);
        toast.error("Failed to update user state. Please try again.");
      }
    }
  };

  const renderStep = () => {
    const props = {
      onComplete: handleStepComplete,
      onBack: handleBack,
      data: stepData,
      isLoading: saveMutation.isPending || isLoadingData,
      currentStep: currentStep,
    };

    switch (currentStep) {
      case basicInfo:
        return (
          <BasicInfo
            {...props}
            data={{
              firstName: basicDetails?.first_name!,
              lastName: basicDetails?.last_name!,
              gender: basicDetails?.gender!,
              dateOfBirth: basicDetails?.date_of_birth!,
              phoneNumber: basicDetails?.phone_number!,
              email: basicDetails?.email!,
              parentEmail: basicDetails?.parent_email!,
              aboutMe: basicDetails?.about!,
              currentGrade: basicDetails?.current_grade
                ? String(basicDetails.current_grade)
                : "",
            }}
          />
        );
      // case resume:
      //   return <Resume {...props} data={{ resume: stepData?.resume }} />;
      case education:
        return (
          <Education
            {...props}
            data={{ educations: stepData?.educations || [] }}
            dateOfbirth={basicDetails?.date_of_birth!}
          />
        );
      case work:
        return (
          <Work
            {...props}
            data={{ works: stepData?.works || [] }}
            dateOfbirth={basicDetails?.date_of_birth!}
          />
        );

      case interests:
        return <Interest {...props} />;
      // case extraActivities:
      //   return <ExtraActivities {...props} />;
      case major:
        // @ts-ignore
        return <Major {...props} />;
      case finalize:
        return <Finalize {...props} />;
      default:
        return <p>Something went wrong.</p>;
    }
  };

  return (
    <div className="w-full min-h-screen flex items-start overflow-x-hidden">
      <OnboardingSidebar
        currentStep={currentStep}
        completedSteps={completedSteps}
      />

      <div className="flex flex-col h-full w-full">
        <Header user={user} onboarding={true} />

        <div className="flex-1 overflow-y-auto overflow-x-hidden mx-auto flex items-center w-11/12 mt-24">
          {showCongratulations ? (
            <Congratulations />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{
                  opacity: 0,
                  x: visitedSteps.includes(currentStep) ? -100 : 100,
                }}
                animate={{
                  opacity: 1,
                  x: 0,
                }}
                exit={{
                  opacity: 0,
                  x: visitedSteps.includes(currentStep) ? 100 : -100,
                }}
                transition={{
                  type: "tween",
                  ease: "easeInOut",
                  duration: 0.4,
                }}
                className="w-full"
              >
                {renderStep()}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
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
