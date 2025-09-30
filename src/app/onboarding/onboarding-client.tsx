"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ONBOARDING_STEPS from "@/constants/onboarding-constants";
import Link from "next/link";
import BasicInfo from "./steps/basic-info";
import type { BasicInfoData } from "@/types/onboarding";
import toast from "react-hot-toast";
import { motion } from "framer-motion";
import type { User } from "@/types/user";
import { useUserStore } from "@/store/userStore";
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
import { updateUserInfo } from "@/lib/actions/user/update-user";

// Define a better-auth compatible user type
interface BetterAuthUser {
  id: string;
  email: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  image?: string;
  roles?: string[];
}

interface OnboardingClientProps {
  user: BetterAuthUser;
  basicDetails?: User;
}

// Floating User Info Component
function FloatingUserInfo({ user }: { user: BetterAuthUser }) {
  const handleLogout = async () => {
    posthog.reset(true);
    await logout();
  };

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
                <AvatarImage src={user.image} alt={user.name || "User"} />
              )}
              <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                {user.firstName?.charAt(0) || user.email?.charAt(0) || "U"}
                {user.lastName?.charAt(0) || ""}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">
                {user.name ||
                  `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
                  "User"}
              </p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer" onClick={handleLogout}>
            Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export default function OnboardingClient({
  user,
  basicDetails,
}: {
  user: BetterAuthUser;
  basicDetails: User;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  // Initialize user store
  useEffect(() => {
    const userStore = useUserStore.getState();
    userStore.setUser(basicDetails || null);
  }, [basicDetails]);

  // Track onboarding start
  useEffect(() => {
    posthog.capture("onboarding-basic-info");
  }, []);

  const handleStepComplete = async (data: BasicInfoData) => {
    setIsLoading(true);

    try {
      // Prepare the data for the server action
      const updateData = {
        first_name: data.firstName,
        last_name: data.lastName,
        phone_number: data.phoneNumber
          ? data.phoneNumber.replace(/\D/g, "")
          : undefined, // Remove formatting if provided
        date_of_birth: data.dateOfBirth,
        gender: data.gender as "male" | "female" | "other",
        about: data.aboutMe || "",
        parent_email: data.parentEmail || undefined,
        current_grade: data.currentGrade
          ? parseInt(data.currentGrade, 10)
          : undefined,
        state: "completed", // Mark onboarding as completed
      };

      // Call the server action
      const result = await updateUserInfo(updateData);

      if (result.success) {
        // Update user store with new data
        const userStore = useUserStore.getState();
        userStore.setUser({
          ...basicDetails,
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: updateData.phone_number ?? null,
          dateOfBirth: data.dateOfBirth,
          gender: data.gender,
          about: data.aboutMe ?? null,
          parentEmail: data.parentEmail ?? null,
          currentGrade: updateData.current_grade ?? null,
          state: "completed",
        });

        toast.success("Profile completed successfully!");
        posthog.capture("onboarding-completed");

        // Redirect to dashboard
        router.push("/");
      } else {
        throw new Error(
          "error" in result ? result.error : "Failed to update profile"
        );
      }
    } catch (error) {
      console.error("Error completing onboarding:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to complete profile. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-gradient-to-br from-primary/5 via-background to-primary/10">
      {/* Floating User Info */}
      <FloatingUserInfo user={user} />

      {/* Main Content */}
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
              </div>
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
              <BasicInfo
                onComplete={handleStepComplete}
                onBack={() => {}} // Not needed for simplified flow
                data={{
                  firstName: basicDetails?.firstName ?? "",
                  lastName: basicDetails?.lastName ?? "",
                  gender: basicDetails?.gender ?? "",
                  dateOfBirth: basicDetails?.dateOfBirth ?? "",
                  phoneNumber: basicDetails?.phoneNumber ?? "",
                  email: basicDetails?.email || user.email,
                  parentEmail: basicDetails?.parentEmail ?? "",
                  aboutMe: basicDetails?.about ?? "",
                  currentGrade: basicDetails?.currentGrade?.toString() ?? "",
                }}
                isLoading={isLoading}
                currentStep="basic-info"
              />
            </motion.div>
          </div>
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
