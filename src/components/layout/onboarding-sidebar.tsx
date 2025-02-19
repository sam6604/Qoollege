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
import { motion } from "framer-motion";
import { useSession } from "next-auth/react";
import Link from "next/link";

export function OnboardingSidebar({
  currentStep,
  completedSteps,
}: {
  currentStep: string;
  completedSteps: Array<string>;
}) {
  const currentStepIndex = ONBOARDING_STEPS.findIndex(
    (step) => step.value === currentStep
  );
  return (
    <Sidebar>
      <SidebarHeader className="">
        <Link
          href={"/"}
          className="flex items-center gap-2 text-sm text-black/60 pl-2 group"
        >
          <MoveLeft className="h-4 w-4" />
          <div>Back to Dashboard</div>
        </Link>

        <div className="p-1 h-20">
          <Logo />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup className="mt-20">
          <div className="h-full flex flex-col justify-center px-4">
            <div className="flex flex-col gap-2 mb-8">
              {/* <p className="text-base text-sidebar-foreground">Welcome to !</p> */}
              <h2 className="text-xl md:text-2xl  font-semibold text-sidebar-foreground">
                Setup your Account
              </h2>
            </div>
            <div className="relative">
              <motion.div
                className="absolute left-0 top-0"
                initial={false}
                animate={{ top: `${currentStepIndex * -4 || 6}px` }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                <ChevronRight className="h-5 w-5 text-primary" />
              </motion.div>
              {ONBOARDING_STEPS.map((step: IOnboardingStep) => {
                const isStepCompleted = completedSteps.includes(step.value);
                return (
                  <motion.div
                    key={step.value}
                    className="flex items-center gap-2 ml-6 mb-2"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    {isStepCompleted && (
                      <CheckCircle className="size-4 text-green-700/60" />
                    )}
                    <p
                      className={`text-lg ${
                        isStepCompleted
                          ? "opacity-40"
                          : step.value === currentStep
                          ? "font-medium"
                          : "opacity-50"
                      }`}
                    >
                      {step.sidebarName}
                    </p>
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
