"use client";

import React, { useEffect } from "react";
import {
  getYear,
  differenceInYears,
  format as formatDate,
  parse,
} from "date-fns";
import OnboardingCard from "@/components/onboarding/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { InfoIcon } from "lucide-react";
import { type BasicInfoData, basicInfoSchema } from "@/types/onboarding";
import toast from "react-hot-toast";

import GradeSelector from "@/components/ui/grade-selector";

interface BasicInfoProps {
  onComplete: (data: BasicInfoData) => void;
  onBack: () => void;
  data: Partial<BasicInfoData>;
  isLoading: boolean;
  currentStep?: string;
}

export default function BasicInfo({
  onComplete,
  onBack,
  data,
  isLoading,
  currentStep,
}: BasicInfoProps) {
  const [formData, setFormData] = React.useState<BasicInfoData>({
    firstName: data.firstName || "",
    lastName: data.lastName || "",
    gender: data.gender || "",
    dateOfBirth: data.dateOfBirth || "",
    phoneNumber: data.phoneNumber || "",
    email: data.email || "",
    parentEmail: data.parentEmail || "",
    aboutMe: data.aboutMe || "",
    currentGrade: data.currentGrade || "",
  });
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof BasicInfoData, string>>
  >({});
  const [isFormValid, setIsFormValid] = React.useState(false);

  useEffect(() => {
    // Check if all required fields are filled
    const requiredFields: (keyof BasicInfoData)[] = [
      "firstName",
      "lastName",
      "gender",
    ];
    
    // Add parentEmail to required fields if user is under 18
    if (formData.dateOfBirth) {
      const age = calculateAge(formData.dateOfBirth);
      if (age < 18) {
        requiredFields.push("parentEmail");
      }
    }
    
    const allRequiredFieldsFilled = requiredFields.every(
      (field) => formData[field] && formData[field]?.trim() !== ""
    );

    // Update form validity state
    setIsFormValid(allRequiredFieldsFilled);
  }, [formData]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    // Allow only alphabets and limit the length to 64 characters
    if (/^[\p{L}'-]*$/u.test(value) && value.length <= 64) {
      setFormData((prev) => ({ ...prev, [name]: value }));
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleEmailChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    // Allowed characters in email
    const allowedEmailCharacters = /^[a-zA-Z0-9@._+-]*$/;

    // Max email length (customizable)
    const maxEmailLength = 100;

    // Reject invalid input
    if (!allowedEmailCharacters.test(value) || value.length > maxEmailLength) {
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleTAChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSelectChange = (name: keyof BasicInfoData) => (value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, "").slice(0, 10);
    const formattedValue = value.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3");
    setFormData((prev) => ({ ...prev, phoneNumber: formattedValue }));
    setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
  };

  const calculateAge = (birthDate: string): number => {
    const today = new Date();
    // Parse the stored YYYY-MM-DD string as a local date (no timezone shift)
    const birth = new Date(`${birthDate}T00:00:00`);
    return differenceInYears(today, birth);
  };

  const handleDateChange = (date: Date | undefined) => {
    if (!date) {
      setFormData((prev) => ({ ...prev, dateOfBirth: "" }));
      setErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
      return;
    }

    // Store the date as a plain YYYY-MM-DD string (local date, no timezone)
    const dateString = formatDate(date, "yyyy-MM-dd");

    setFormData((prev) => ({
      ...prev,
      dateOfBirth: dateString,
    }));
    setErrors((prev) => ({ ...prev, dateOfBirth: undefined }));
  };

  const handleNext = async () => {
    try {
      const validatedData = basicInfoSchema.safeParse(formData);

      if (!validatedData.success) {
        // Show the first validation error
        toast.error(validatedData.error.issues[0].message);
        return;
      }
      
      // Pass the validated data to the parent component
      // The parent (onboarding-client) will handle the server action call
      onComplete(validatedData.data);
    } catch (error: any) {
      console.log(error.message);
      toast.error("An error occurred. Please try again.");
    }
  };

  const memoizedDate = React.useMemo(
    () =>
      formData.dateOfBirth
        ? parse(formData.dateOfBirth, "yyyy-MM-dd", new Date())
        : undefined,
    [formData.dateOfBirth]
  );

  return (
    <>
      <OnboardingCard
        heading="Basic Information"
        subHeading="We need some of your information."
        onNext={handleNext}
        // onBack={onBack}
        firstStep
        isLoading={isLoading}
        disabled={!isFormValid}
        currentStep={currentStep}
      >
        <div className="space-y-4 mt-8">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="firstName">
                First Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="firstName"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                className={errors.firstName ? "border-red-500" : ""}
              />
              {errors.firstName && (
                <p className="text-sm text-red-500 mt-1">{errors.firstName}</p>
              )}
            </div>
            <div>
              <Label htmlFor="lastName">
                Last Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="lastName"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                className={errors.lastName ? "border-red-500" : ""}
              />
              {errors.lastName && (
                <p className="text-sm text-red-500 mt-1">{errors.lastName}</p>
              )}
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="gender">
                Gender <span className="text-red-500">*</span>
              </Label>
              <Select
                onValueChange={handleSelectChange("gender")}
                value={formData.gender}
              >
                <SelectTrigger
                  className={errors.gender ? "border-red-500" : ""}
                >
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="non-binary">
                    Non-Binary / Prefer not to say
                  </SelectItem>
                </SelectContent>
              </Select>
              {errors.gender && (
                <p className="text-sm text-red-500 mt-1">{errors.gender}</p>
              )}
            </div>
            <div>
              <Label
                htmlFor="dateOfBirth"
                className="flex items-center gap-3 mt-1"
              >
                Date of Birth
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <InfoIcon className="h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>
                        We need this information to confirm your age and
                        determine whether we need parental or guardianship
                        consent
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <DatePicker
                className="mt-1"
                selectedDate={memoizedDate}
                setDateFn={handleDateChange}
                startYear={getYear(new Date()) - 100}
                endYear={getYear(new Date())}
                maxDate={new Date()}
              />
              {errors.dateOfBirth && (
                <p className="text-sm text-red-500 mt-1">
                  {errors.dateOfBirth}
                </p>
              )}
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <GradeSelector
              value={formData.currentGrade}
              onValueChange={handleSelectChange("currentGrade")}
              error={errors.currentGrade}
              label="What grade are you in?"
              placeholder="Select your current grade"
            />
            <div></div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <div className="flex">
                <span className="inline-flex items-center px-3 text-sm text-foreground bg-background border border-r-0 border-input rounded-l-md">
                  +1
                </span>
                <Input
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handlePhoneChange}
                  className={`rounded-l-none ${errors.phoneNumber ? "border-red-500" : ""}`}
                  placeholder="(123) 456-7890"
                />
              </div>
              {errors.phoneNumber && (
                <p className="text-sm text-red-500 mt-1">
                  {errors.phoneNumber}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="email">
                Email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                disabled
                className={errors.email ? "border-red-500" : ""}
              />
              {errors.email && (
                <p className="text-sm text-red-500 mt-1">{errors.email}</p>
              )}
            </div>
          </div>
          {/* Parent Email - Always shown */}
          <div>
            <Label htmlFor="parentEmail">
              Parent's Email
              {formData.dateOfBirth && calculateAge(formData.dateOfBirth) < 18 && (
                <span className="text-red-500"> *</span>
              )}
              {formData.dateOfBirth && calculateAge(formData.dateOfBirth) >= 18 && (
                <span className="text-xs text-muted-foreground ml-1">(Optional)</span>
              )}
            </Label>
            <Input
              id="parentEmail"
              name="parentEmail"
              type="email"
              value={formData.parentEmail || ""}
              onChange={handleEmailChange}
              className={errors.parentEmail ? "border-red-500" : ""}
              placeholder="Enter parent's email"
            />
            {errors.parentEmail && (
              <p className="text-sm text-red-500 mt-1">
                {errors.parentEmail}
              </p>
            )}
            {formData.dateOfBirth && calculateAge(formData.dateOfBirth) < 18 && (
              <p className="text-xs text-muted-foreground mt-1">
                Required for users under 18. Your parent will receive an invitation to view your progress.
              </p>
            )}
            {formData.dateOfBirth && calculateAge(formData.dateOfBirth) >= 18 && (
              <p className="text-xs text-muted-foreground mt-1">
                If provided, your parent will receive an invitation to view your progress.
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="aboutMe">About Me</Label>
            <Textarea
              id="aboutMe"
              name="aboutMe"
              value={formData.aboutMe}
              onChange={handleTAChange}
              rows={4}
              className={errors.aboutMe ? "border-red-500" : ""}
              maxLength={1000}
            />
            {errors.aboutMe && (
              <p className="text-sm text-red-500 mt-1">{errors.aboutMe}</p>
            )}
          </div>
        </div>
      </OnboardingCard>
    </>
  );
}
