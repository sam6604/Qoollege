"use client";

import { ChevronRight, CheckCircle, MoveLeft } from "lucide-react";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
} from "@/components/ui/sidebar";
import ONBOARDING_STEPS, {
  type IOnboardingStep,
} from "@/constants/onboarding-constants";
import { Logo } from "../logo";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useUserStore } from "@/store/userStore";

export function OnboardingSidebar({
  currentStep,
  completedSteps,
}: {
  currentStep: string;
  completedSteps: Array<string>;
}) {
  const [mounted, setMounted] = useState(false);
  const currentStepIndex = ONBOARDING_STEPS.findIndex(
    (step) => step.value === currentStep
  );

  const userData = useUserStore.getState();

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Sidebar variant="floating" collapsible="none">
      <SidebarHeader className="">
        {/* {userData.user?.state !== "basic-info" && (
          <Link
            href={"/"}
            className="flex items-center gap-2 text-sm text-black/60 pl-2 group hover:text-black transition-colors duration-200"
          >
            <MoveLeft className="h-4 w-4" />
            <div>Back to Dashboard</div>
          </Link>
        )} */}

        <div className="p-4 h-20">
          <Logo />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="mt-20">
          <div className="h-full flex flex-col justify-center px-4">
            <div className="flex flex-col gap-2 mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-sidebar-foreground">
                Setup your Account
              </h2>
            </div>
            <div className="relative">
              <AnimatePresence>
                {mounted && (
                  <motion.div
                    className="absolute left-0 top-0 w-full h-10 bg-primary/10 rounded-md"
                    initial={false}
                    animate={{ y: currentStepIndex * 40 }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
              </AnimatePresence>
              {ONBOARDING_STEPS.map((step: IOnboardingStep, index) => {
                const isStepCompleted = completedSteps.includes(step.value);
                const isCurrentStep = step.value === currentStep;
                return (
                  <motion.div
                    key={step.value}
                    className={`flex items-center gap-2 ml-2 mb-2 p-2 rounded-md relative ${
                      isCurrentStep ? "z-10" : ""
                    }`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                  >
                    <div className="flex items-center gap-2">
                      {isStepCompleted ? (
                        <CheckCircle className="size-5 text-green-600" />
                      ) : (
                        <div
                          className={`size-5 rounded-full border ${
                            isCurrentStep
                              ? "border-primary bg-primary"
                              : "border-gray-300"
                          }`}
                        />
                      )}
                      <p
                        className={`text-lg transition-colors duration-200 ${
                          isCurrentStep
                            ? "font-medium text-primary"
                            : isStepCompleted
                            ? "text-gray-600"
                            : "text-gray-400"
                        }`}
                      >
                        {step.sidebarName}
                      </p>
                    </div>
                    {isCurrentStep && (
                      <ChevronRight className="h-5 w-5 text-primary absolute right-2" />
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
