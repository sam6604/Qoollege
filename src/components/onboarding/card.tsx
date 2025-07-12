import React, { type ReactElement } from "react";
import { Button } from "../ui/button";
import Loader from "../ui/loader";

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
}: IOnboardingCardProps) {
  return (
    <div className="bg-[#A1A1A1]/5 w-full border rounded-lg">
      <h2 className="text-center font-bold text-xl text-heading pb-2 pt-8">
        {heading}
      </h2>
      <p className="text-center text-base text-subheading">{subHeading}</p>
      <div className="w-11/12 mx-auto">{children}</div>
      {/* FOOTER  */}
      <div
        className={`w-full  flex items-center p-4 mt-8 border-t ${
          firstStep ? "justify-end" : "justify-between"
        }`}
      >
        {!firstStep && (
          <Button className="rounded-full px-8" variant="outline" onClick={onBack} disabled={isLoading}>
            Back
          </Button>
        )}
        {!hideNextButton && (
          <Button className="rounded-full px-8" onClick={onNext} disabled={isLoading || disabled}>
            {isLoading ? <Loader className="mr-2" /> : null}
            {nextContent}
          </Button>
        )}
      </div>
    </div>
  );
}
