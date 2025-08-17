"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import ONBOARDING_STEPS, {
  basicInfo,
  // education,
  // resume,
  // work,
  // interests,
  // extraActivities,
  // major,
  // finalize,
} from "@/constants/onboarding-constants";
// import { OnboardingSidebar } from "@/components/layout/onboarding-sidebar";
// import { Header } from "@/components/ui/sidebar";
import Link from "next/link";
import BasicInfo from "./steps/basic-info";
// import Education from "./steps/education";
// import Resume from "./steps/resume";
// import Work from "./steps/work";
import type { Session } from "next-auth";
import type { ResumeData } from "@/types/onboarding";
import toast from "react-hot-toast";
import type { EducationData } from "@/types/onboarding";
import type { WorkData } from "@/types/onboarding";
import { Suspense } from "react";
import { fetchWithAuth } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
// import Interest from "./steps/interest";
// import Major from "./steps/major";
// import ExtraActivities from "./steps/extraActivities";
import type { User } from "@/types/user";
// import Congratulations from "./steps/congratulations";
import { useUserStore } from "@/store/userStore";
// import Finalize from "./steps/finalize";
import posthog from "posthog-js";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/app/(auth)/actions/auth-actions";
import Image from "next/image";
import ThemeToggle from "@/components/ui/theme-toggle";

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

// Floating User Info Component
function FloatingUserInfo({ user }: { user: Session["user"] }) {
  return (
    <div className="fixed top-6 right-6 z-50">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative h-12 w-12 rounded-full bg-background shadow-lg hover:shadow-xl transition-all duration-200 border border-border"
          >
            <Avatar className="h-10 w-10">
              {user.image && (
                <AvatarImage src={user.image} alt={`${user.name}`} />
              )}
              <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                {user?.firstName?.charAt(0) + user?.lastName?.charAt(0)}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{user.name}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer" asChild>
            <form action={logout} className="w-full">
              <button
                onClick={() => posthog.reset(true)}
                type="submit"
                className="w-full text-left"
              >
                Log out
              </button>
            </form>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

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

  // Simplified state - only track basic info completion
  const [isCompleted, setIsCompleted] = useState(false);
  const currentStep = "basic-info"; // Fixed to basic-info only

  // Legacy states - commented but kept for reference
  // const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  // const [visitedSteps, setVisitedSteps] = useState<string[]>([]);
  // const [showCongratulations, setShowCongratulations] = useState(false);
  // const [currentStep, setCurrentStep] = useState<string>(
  //   basicDetails?.state || "basic-info"
  // );

  // Legacy useEffect for step navigation - commented out
  // useEffect(() => {
  //   const step = searchParams.get("step");
  //   if (step && ONBOARDING_STEPS.some((s) => s.value === step)) {
  //     const stepIndex = ONBOARDING_STEPS.findIndex((s) => s.value === step);
  //     const currentStateIndex = ONBOARDING_STEPS.findIndex(
  //       (s) => s.value === currentStep
  //     );
  //     if (stepIndex <= currentStateIndex) {
  //       const url = new URL(window.location.href);
  //       url.searchParams.set("step", step);
  //       router.replace(`${url.pathname}${url.search}`);
  //     } else {
  //       const url = new URL(window.location.href);
  //       url.searchParams.set("step", currentStep);
  //       router.replace(`${url.pathname}${url.search}`);
  //     }
  //   }
  // }, [currentStep, router, searchParams]);

  // Legacy useEffect for completed steps - commented out
  // useEffect(() => {
  //   const initializeCompletedSteps = () => {
  //     const currentStateIndex = ONBOARDING_STEPS.findIndex(
  //       (step) => step.value === currentStep
  //     );
  //     if (currentStateIndex > -1) {
  //       const completedStepValues = ONBOARDING_STEPS.slice(
  //         0,
  //         currentStateIndex + 1
  //       ).map((step) => step.value);
  //       setCompletedSteps(completedStepValues);
  //       setVisitedSteps(completedStepValues);
  //     }
  //   };

  //   initializeCompletedSteps();
  // }, [currentStep]);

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
    posthog.capture("onboarding-basic-info");
  }, []);

  const handleStepComplete = async (data: StepData) => {
    try {
      await saveMutation.mutateAsync(data);

      // Update user state to completed and redirect to dashboard
      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=completed`,
          { method: "POST" }
        );

        if (!response.ok) {
          throw new Error("Failed to update user state to completed");
        }

        posthog.capture("onboarding-completed");

        // Redirect to dashboard
        router.push("/");
      } catch (error) {
        console.error("Error updating user state to completed:", error);
        toast.error("Failed to update user state. Please try again.");
      }
    } catch (error) {
      console.error("Error saving step data:", error);
      toast.error("Failed to save data. Please try again.");
    }
  };

  // Legacy complex step handling - commented out
  // const handleStepComplete = async (data: StepData) => {
  //   try {
  //     await saveMutation.mutateAsync(data);
  //     const currentIndex = ONBOARDING_STEPS.findIndex(
  //       (s) => s.value === currentStep
  //     );
  //     const nextStep = ONBOARDING_STEPS[currentIndex + 1]?.value;

  //     console.log(nextStep);
  //     setCompletedSteps((prev) => {
  //       if (!prev.includes(currentStep)) {
  //         return [...prev, currentStep];
  //       }
  //       return prev;
  //     });
  //     setVisitedSteps((prev) => [...prev, currentStep]);

  //     if (nextStep) {
  //       try {
  //         const response = await fetchWithAuth(
  //           `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=${nextStep}`,
  //           { method: "POST" }
  //         );

  //         if (!response.ok) {
  //           throw new Error("Failed to update user state");
  //         }

  //         posthog.capture("onboarding", {
  //           step: nextStep,
  //         });

  //         setCurrentStep(nextStep);

  //         const url = new URL(window.location.href);
  //         url.searchParams.set("step", nextStep);
  //         router.push(`${url.pathname}${url.search}`);
  //       } catch (error) {
  //         console.error("Error updating user state:", error);
  //         toast.error("Failed to update user state. Please try again.");
  //       }
  //     } else {
  //       // All steps completed
  //       try {
  //         const response = await fetchWithAuth(
  //           `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=completed`,
  //           { method: "POST" }
  //         );

  //         if (!response.ok) {
  //           throw new Error("Failed to update user state to completed");
  //         }

  //         setShowCongratulations(true);
  //       } catch (error) {
  //         console.error("Error updating user state to completed:", error);
  //         toast.error("Failed to update user state. Please try again.");
  //       }
  //     }
  //   } catch (error) {
  //     console.error("Error saving step data:", error);
  //     toast.error("Failed to save data. Please try again.");
  //   }
  // };

  // Legacy back handler - not needed for simplified flow
  // const handleBack = async () => {
  //   const currentIndex = ONBOARDING_STEPS.findIndex(
  //     (s) => s.value === currentStep
  //   );
  //   if (currentIndex > 0) {
  //     const prevStep = ONBOARDING_STEPS[currentIndex - 1].value;
  //     setVisitedSteps((prev) => prev.filter((step) => step !== currentStep));

  //     try {
  //       const response = await fetchWithAuth(
  //         `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/users/state?new_state=${prevStep}`,
  //         { method: "POST" }
  //       );

  //       if (!response.ok) {
  //         throw new Error("Failed to update user state");
  //       }
  //       setCurrentStep(prevStep);

  //       const url = new URL(window.location.href);
  //       url.searchParams.set("step", prevStep);
  //       router.push(`${url.pathname}${url.search}`);
  //     } catch (error) {
  //       console.error("Error updating user state:", error);
  //       toast.error("Failed to update user state. Please try again.");
  //     }
  //   }
  // };

  const renderStep = () => {
    const props = {
      onComplete: handleStepComplete,
      onBack: () => {}, // Dummy function since we don't need back functionality for simplified flow
      data: stepData,
      isLoading: saveMutation.isPending || isLoadingData,
      currentStep: currentStep,
    };

    // Only render basic info step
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

    // Legacy switch statement - commented out
    // switch (currentStep) {
    //   case basicInfo:
    //     return (
    //       <BasicInfo
    //         {...props}
    //         data={{
    //           firstName: basicDetails?.first_name!,
    //           lastName: basicDetails?.last_name!,
    //           gender: basicDetails?.gender!,
    //           dateOfBirth: basicDetails?.date_of_birth!,
    //           phoneNumber: basicDetails?.phone_number!,
    //           email: basicDetails?.email!,
    //           parentEmail: basicDetails?.parent_email!,
    //           aboutMe: basicDetails?.about!,
    //           currentGrade: basicDetails?.current_grade
    //             ? String(basicDetails.current_grade)
    //             : "",
    //         }}
    //       />
    //     );
    //   // case resume:
    //   //   return <Resume {...props} data={{ resume: stepData?.resume }} />;
    //   case education:
    //     return (
    //       <Education
    //         {...props}
    //         data={{ educations: stepData?.educations || [] }}
    //         dateOfbirth={basicDetails?.date_of_birth!}
    //       />
    //     );
    //   case work:
    //     return (
    //       <Work
    //         {...props}
    //         data={{ works: stepData?.works || [] }}
    //         dateOfbirth={basicDetails?.date_of_birth!}
    //       />
    //     );

    //   case interests:
    //     return <Interest {...props} />;
    //   // case extraActivities:
    //   //   return <ExtraActivities {...props} />;
    //   case major:
    //     // @ts-ignore
    //     return <Major {...props} />;
    //   case finalize:
    //     return <Finalize {...props} />;
    //   default:
    //     return <p>Something went wrong.</p>;
    // }
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary/10">
      {/* Floating User Info */}
      <FloatingUserInfo user={user} />

      {/* Legacy sidebar - commented out */}
      {/* <OnboardingSidebar
        currentStep={currentStep}
        completedSteps={completedSteps}
      /> */}

      {/* Legacy Header - removed */}
      {/* <Header user={user} onboarding={true} /> */}

      {/* 2-Column Layout for Desktop, Single Column for Mobile */}
      <div className="container mx-auto px-4 lg:px-8 py-8 lg:py-16">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 items-center min-h-screen lg:min-h-0">
          {/* Left Column - Welcome Content */}
          <div className="order-2 lg:order-1 space-y-8">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-6"
            >
              {/* Logo/Brand */}
              <div className="flex items-center space-x-3">
                {/* <div className="w-12 h-12 bg-main rounded-xl flex items-center justify-center">
                  <span className="text-white font-bold text-xl">Q</span>
                </div>
                <span className="text-2xl font-bold text-gray-900">
                  Qoollege
                </span> */}
                <Image
                  width={200}
                  height={200}
                  src={"/qoollege.png"}
                  alt="logo"
                  className="block dark:hidden px-2 pt-3 ml-2"
                />
                <Image
                  width={200}
                  height={200}
                  src={"/qoollege-dark.png"}
                  alt="logo"
                  className="hidden dark:block px-2 pt-3 ml-2"
                />
              </div>

              {/* Main Heading */}
              <div className="space-y-4">
                <h1 className="text-4xl lg:text-5xl font-bold text-foreground">
                  Before you get
                  <span className="block text-primary">started...</span>
                </h1>
                <p className="text-xl lg:text-2xl text-muted-foreground leading-relaxed">
                  {"Let's personalize your experience."}
                </p>
                {/* <p className="text-lg text-gray-500 leading-relaxed max-w-md">
                  We just need a few details to tailor Qoollege specifically for
                  your academic journey.
                </p> */}
              </div>

              {/* Feature Points */}
              {/* <div className="space-y-4 pt-4">
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-main rounded-full"></div>
                  <span className="text-gray-600">
                    Personalized college recommendations
                  </span>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-main rounded-full"></div>
                  <span className="text-gray-600">
                    Tailored application guidance
                  </span>
                </div>
                <div className="flex items-center space-x-3">
                  <div className="w-2 h-2 bg-main rounded-full"></div>
                  <span className="text-gray-600">
                    Academic progress tracking
                  </span>
                </div>
              </div> */}
            </motion.div>
          </div>

          {/* Right Column - Form */}
          <div className="order-1 lg:order-2">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="w-full"
            >
              {renderStep()}
            </motion.div>
          </div>

          {/* Legacy congratulations and step animation - commented out */}
          {/* {showCongratulations ? (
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
          )} */}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-center gap-6 text-muted-foreground text-sm py-8 mt-16">
          <Link
            className="hover:text-primary transition-colors"
            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/privacy-policy"}
          >
            Privacy Policy
          </Link>
          <div className="w-1 h-1 bg-border rounded-full"></div>
          <Link
            className="hover:text-primary transition-colors"
            href={process.env.NEXT_PUBLIC_MARKETING_URL + "/terms-conditions"}
          >
            Terms & Conditions
          </Link>
        </div>
      </div>

      {/* Theme Toggle */}
      <ThemeToggle />
    </div>
  );
}
