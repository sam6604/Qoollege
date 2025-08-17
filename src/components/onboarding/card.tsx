import React, { type ReactElement } from "react";
import { Button } from "../ui/button";
import Loader from "../ui/loader";
import { useRouter } from "next/navigation";

interface IOnboardingCardProps {
  heading?: string;
  subHeading?: string;
  children: ReactElement;
  firstStep?: boolean;
  onBack?: () => void;
  onNext?: () => void;
  isLoading?: boolean;
  nextContent?: string;
  hideNextButton?: boolean;
  disabled?: boolean;
  currentStep?: string;
}

export default function OnboardingCard({
  heading,
  subHeading,
  children,
  firstStep,
  onBack,
  onNext,
  isLoading = false,
  nextContent = "Next",
  hideNextButton = false,
  disabled = false,
  currentStep,
}: IOnboardingCardProps) {
  const router = useRouter();

  const handleSkipToDashboard = () => {
    router.push("/");
  };

  return (
    <div className="bg-card w-full rounded-2xl shadow-xs border border-border overflow-hidden">
      {/* Header section with main color accent */}
      <div className="bg-gradient-to-r from-primary/5 to-primary/10 px-8 pt-12 pb-8">
        <p className="text-left text-base md:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {"We just need a few details to know for your academic journey."}
        </p>
      </div>

      {/* Content section */}
      <div className="px-8 py-6">{children}</div>

      {/* Footer section */}
      <div className="bg-muted/30 border-t border-border px-8 py-6">
        <div
          className={`w-full flex items-center ${
            firstStep ? "justify-end" : "justify-between"
          }`}
        >
          {!firstStep && (
            <Button
              className="rounded-full px-6 py-2.5 text-sm font-medium"
              variant="outline"
              onClick={onBack}
              disabled={isLoading}
            >
              Back
            </Button>
          )}
          <div className="flex items-center gap-3">
            {currentStep !== "basic-info" && (
              <Button
                className="rounded-full px-6 py-2.5 text-sm font-medium"
                variant="ghost"
                onClick={handleSkipToDashboard}
                disabled={isLoading}
              >
                Continue later
              </Button>
            )}
            {!hideNextButton && (
              <Button
                className="rounded-full px-8 py-2.5 text-sm font-medium shadow-xs transition-all duration-200 hover:shadow-md"
                onClick={onNext}
                disabled={isLoading || disabled}
              >
                {isLoading ? <Loader className="mr-2" /> : null}
                {nextContent}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
