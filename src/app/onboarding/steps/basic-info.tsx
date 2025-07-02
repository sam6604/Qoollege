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
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import { useUserStore } from "@/store/userStore";

import { ParentConsentDialog } from "@/components/onboarding/parent-consent-dialog";
import GradeSelector from "@/components/ui/grade-selector";

interface BasicInfoProps {
  onComplete: (data: BasicInfoData) => void;
  onBack: () => void;
  data: Partial<BasicInfoData>;
  isLoading: boolean;
}

export default function BasicInfo({
  onComplete,
  onBack,
  data,
  isLoading,
}: BasicInfoProps) {
  console.log("data", data);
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

  const [showParentEmail, setShowParentEmail] = React.useState(false);
  const [showConsentDialog, setShowConsentDialog] = React.useState(false);
  const [consentGiven, setConsentGiven] = React.useState(false);

  // Check localStorage for consent on component mount
  useEffect(() => {
    const storedConsent = localStorage.getItem("parentalConsentGiven");
    if (storedConsent === "true") {
      setConsentGiven(true);
    }
  }, []);

  useEffect(() => {
    // Check if all required fields are filled
    const requiredFields: (keyof BasicInfoData)[] = [
      "firstName",
      "lastName",
      "gender",
      "phoneNumber",
    ];
    // Add parentEmail to required fields if user is under 18
    if (showParentEmail) {
      requiredFields.push("parentEmail");
    }
    const allRequiredFieldsFilled = requiredFields.every(
      (field) => formData[field] && formData[field]?.trim() !== ""
    );

    // Update form validity state
    setIsFormValid(allRequiredFieldsFilled);
  }, [formData, showParentEmail]);

  // Add this useEffect after the other useEffect for form validation
  useEffect(() => {
    // Show parent email field if it already exists in the data
    if (data.parentEmail && data.parentEmail.trim() !== "") {
      setShowParentEmail(true);
    }

    // If date of birth exists, check age to determine if parent email should be shown
    if (data.dateOfBirth) {
      const age = calculateAge(data.dateOfBirth);
      if (age < 18) {
        setShowParentEmail(true);
        // Set consent as given if parent email already exists and user is under 18
        if (data.parentEmail && data.parentEmail.trim() !== "") {
          setConsentGiven(true);
          localStorage.setItem("parentalConsentGiven", "true");
        }
      }
    }
  }, [data.parentEmail, data.dateOfBirth]);

  const handleDialogOpenChange = (open: boolean) => {
    // Only allow closing the dialog through the confirm button
    // If trying to close the dialog (open = false), do nothing
    if (open === false) {
      return;
    }
    setShowConsentDialog(open);
  };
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
      // Only hide parent email if there's no value in it
      if (!formData.parentEmail || formData.parentEmail.trim() === "") {
        setShowParentEmail(false);
      }
      return;
    }

    // Store the date as a plain YYYY-MM-DD string (local date, no timezone)
    const dateString = formatDate(date, "yyyy-MM-dd");

    setFormData((prev) => ({
      ...prev,
      dateOfBirth: dateString,
    }));
    setErrors((prev) => ({ ...prev, dateOfBirth: undefined }));

    // Check if user is under 18
    const age = calculateAge(dateString);
    if (age < 18) {
      // Only show consent dialog if consent hasn't been given before
      if (!consentGiven) {
        setShowConsentDialog(true);
      } else {
        // If consent was already given, just show parent email field
        setShowParentEmail(true);
      }
    } else {
      // If user is 18+, clear parent email and hide the field
      setFormData((prev) => ({ ...prev, parentEmail: "" }));
      setShowParentEmail(false);
    }
  };

  const handleConsentConfirm = () => {
    // Store consent in localStorage
    localStorage.setItem("parentalConsentGiven", "true");
    setConsentGiven(true);
    setShowParentEmail(true);
    setShowConsentDialog(false);
  };

  const handleConsentCancel = () => {
    // Reset the date of birth
    setFormData((prev) => ({ ...prev, dateOfBirth: data.dateOfBirth || "" }));
    setShowConsentDialog(false);
    // Clear parent email and hide the field
    setFormData((prev) => ({ ...prev, parentEmail: "" }));
    setShowParentEmail(false);
  };

  const handleNext = async () => {
    try {
      // Check if parent email is required but not provided
      if (
        showParentEmail &&
        (!formData.parentEmail || formData.parentEmail.trim() === "")
      ) {
        setErrors((prev) => ({
          ...prev,
          parentEmail: "Parent email is required for users under 18",
        }));
        return;
      }

      // Create a copy of the form data for validation
      const dataToValidate = { ...formData };

      // If parent email field is not shown, set it to null to bypass email validation
      if (!showParentEmail) {
        dataToValidate.parentEmail = "";
      }

      const validatedData = basicInfoSchema.safeParse(dataToValidate);

      if (!validatedData.success) {
        // toast.error(validatedData.error)
        toast.error(validatedData.error.issues[0].message);

        return;
      }
      const requestData = {
        first_name: validatedData.data.firstName,
        last_name: validatedData.data.lastName,
        email: validatedData.data.email,
        date_of_birth: validatedData.data.dateOfBirth || "", // Already in YYYY-MM-DD format
        gender: validatedData.data.gender,
        phone_number: validatedData.data.phoneNumber.replace(/\D/g, ""), // Remove non-numeric characters
        about: validatedData.data.aboutMe,
        parent_email: showParentEmail ? validatedData.data.parentEmail : null,
        current_grade: validatedData.data.currentGrade && validatedData.data.currentGrade !== "not_a_student" 
          ? parseInt(validatedData.data.currentGrade, 10) 
          : null,
      };

      // console.log("Request Data:", JSON.stringify(requestData, null, 2))

      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
        {
          method: "PATCH",
          body: JSON.stringify(requestData),
        }
      );
      if (!response.ok) {
        const status = response.status;
        console.error(`HTTP error: ${status}`);

        let errorMessage = "An unexpected error occurred. Please try again.";

        try {
          const errorData = await response.json();

          switch (status) {
            case 400:
              // Bad request - validation errors
              if (errorData.message) {
                errorMessage = errorData.message;
              } else if (errorData.errors && Array.isArray(errorData.errors)) {
                errorMessage =
                  errorData.errors[0]?.message ||
                  "Please check your input and try again.";
              } else {
                errorMessage = "Please check your information and try again.";
              }
              break;

            case 401:
              errorMessage = "Your session has expired. Please sign in again.";
              // Optionally redirect to login
              // window.location.href = "/sign-in";
              break;

            case 403:
              errorMessage =
                "You don't have permission to update this information.";
              break;

            case 404:
              errorMessage =
                "Your account information could not be found. Please contact support.";
              break;

            case 409:
              // Conflict - usually duplicate data
              if (errorData.message && errorData.message.includes("email")) {
                errorMessage =
                  "This email address is already in use. Please use a different email.";
              } else if (
                errorData.message &&
                errorData.message.includes("phone")
              ) {
                errorMessage =
                  "This phone number is already in use. Please use a different number.";
              } else {
                errorMessage =
                  errorData.message ||
                  "This information conflicts with existing data. Please check your details.";
              }
              break;

            case 422:
              // Unprocessable entity - validation errors
              if (errorData.message) {
                errorMessage = errorData.message;
              } else if (errorData.errors) {
                // Handle field-specific errors
                const fieldErrors = Object.values(errorData.errors).flat();
                errorMessage = "Please check your information and try again.";
              } else {
                errorMessage = "Please check your information and try again.";
              }
              break;

            case 429:
              errorMessage =
                "Too many requests. Please wait a moment and try again.";
              break;

            case 500:
              errorMessage =
                "Our server encountered an error. Please try again in a few moments.";
              break;

            case 502:
            case 503:
            case 504:
              errorMessage =
                "Our service is temporarily unavailable. Please try again in a few minutes.";
              break;

            default:
              // Use server message if available, otherwise use generic message
              errorMessage =
                errorData.message ||
                "An unexpected error occurred. Please try again.";
          }
        } catch (parseError) {
          console.error("Failed to parse error response:", parseError);
          // Fallback error messages based on status code only
          switch (status) {
            case 400:
              errorMessage = "Please check your information and try again.";
              break;
            case 401:
              errorMessage = "Your session has expired. Please sign in again.";
              break;
            case 403:
              errorMessage =
                "You don't have permission to update this information.";
              break;
            case 404:
              errorMessage = "Your account information could not be found.";
              break;
            case 409:
              errorMessage = "This information conflicts with existing data.";
              break;
            case 422:
              errorMessage = "Please check your information and try again.";
              break;
            case 429:
              errorMessage =
                "Too many requests. Please wait a moment and try again.";
              break;
            case 500:
              errorMessage =
                "Our server encountered an error. Please try again.";
              break;
            case 502:
            case 503:
            case 504:
              errorMessage =
                "Our service is temporarily unavailable. Please try again later.";
              break;
            default:
              errorMessage = "An unexpected error occurred. Please try again.";
          }
        }

        toast.error(errorMessage);
        return;
      }
      const res = await response.json();
      toast.success("Details updated successfully!");
      useUserStore.setState({
        user: res,
      });
      onComplete(validatedData.data);
    } catch (error: any) {
      console.log(error.message);
      toast.error("An error occurred. Please try again.");
    }
  };

  const [fetchedData, setFetchedData] =
    React.useState<Partial<BasicInfoData> | null>(null);

  // useEffect(() => {
  //   const fetchInfo = async () => {
  //     try {
  //       const response = await fetchWithAuth(
  //         `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
  //         {
  //           method: "GET",
  //         }
  //       );

  //       if (!response.ok) {
  //         throw new Error("Failed to fetch user details");
  //       }

  //       const result = await response.json();
  //       // console.log("API Response:", result)

  //       setFormData({
  //         firstName: result.first_name || "",
  //         lastName: result.last_name || "",
  //         gender: result.gender || "",
  //         aboutMe: result.about || "",
  //         email: result.email || "",
  //         dateOfBirth: result.date_of_birth ? result.date_of_birth : "",
  //         phoneNumber: result.phone_number || "",
  //       });
  //     } catch (error: any) {
  //       console.error("Error fetching user details:", error);
  //       toast.error("Something went wrong while fetching the details.");
  //     }
  //   };

  //   fetchInfo();
  // }, []);

  const memoizedDate = React.useMemo(
    () =>
      formData.dateOfBirth
        ? parse(formData.dateOfBirth, "yyyy-MM-dd", new Date())
        : undefined,
    [formData.dateOfBirth]
  );

  // const calculateAge = (birthDate: string): number => {
  //   const today = new Date()
  //   const birth = new Date(birthDate)
  //   let age = today.getFullYear() - birth.getFullYear()
  //   const monthDiff = today.getMonth() - birth.getMonth()
  //   if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
  //     age--
  //   }
  //   return age
  // }

  // const userAge = formData.dateOfBirth ? calculateAge(formData.dateOfBirth) : 0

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
              <Label htmlFor="phoneNumber">
                Phone Number <span className="text-red-500">*</span>
              </Label>
              <div className="flex">
                <span className="inline-flex items-center px-3 text-sm text-gray-900 bg-white border border-r-0 border-gray-300 rounded-l-md">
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
          {showParentEmail && (
            <div>
              <Label htmlFor="parentEmail">
                Parent's Email <span className="text-red-500">*</span>
              </Label>
              <Input
                id="parentEmail"
                name="parentEmail"
                type="email"
                value={formData.parentEmail || ""}
                onChange={handleEmailChange}
                className={errors.parentEmail ? "border-red-500" : ""}
              />
              {errors.parentEmail && (
                <p className="text-sm text-red-500 mt-1">
                  {errors.parentEmail}
                </p>
              )}
            </div>
          )}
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
      {/* Age Consent Dialog */}
      <ParentConsentDialog
        open={showConsentDialog}
        onOpenChange={setShowConsentDialog}
        onConfirm={handleConsentConfirm}
        onCancel={handleConsentCancel}
        showCancelButton={false}
      />
    </>
  );
}
