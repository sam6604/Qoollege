"use client";

import { useRouter } from "next/navigation"; // Import useRouter
import { useState } from "react";
import Link from "next/link";
import { CheckCircle, XCircle, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { Logo } from "@/components/logo";

import { DatePicker } from "@/components/ui/date-picker";

import Loader from "@/components/ui/loader";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { baseSchema, FormData } from "@/types/auth";
import { login } from "@/app/(auth)/actions/auth-actions";
import OAuthButtons from "./oauth-buttons";
import toast from "react-hot-toast";
import { ParentConsentDialog } from "@/components/onboarding/parent-consent-dialog";
import posthog from "posthog-js";

const passwordRequirements = [
  { label: "At least 8 characters", test: (val: string) => val.length >= 8 },
  { label: "One uppercase letter", test: (val: string) => /[A-Z]/.test(val) },
  { label: "One lowercase letter", test: (val: string) => /[a-z]/.test(val) },
  { label: "One number", test: (val: string) => /[0-9]/.test(val) },
];

// API call for signup
// const signUpApi = async (data: FormData): Promise<{ success: boolean }> => {
//   console.log('API Call with data:', data);
//   return new Promise((resolve) => {
//     setTimeout(() => {
//       resolve({ success: true });
//     }, 2000);
//   });
// };

const signUpApi = async (
  data: FormData
): Promise<{ success: boolean } | any> => {
  try {
    console.log("API payload:", {
      email: data.email,

      password: data.password,

      first_name: data.firstName,

      last_name: data.lastName,

      date_of_birth: data.dateOfBirth?.toISOString().split("T")[0],

      parent_email: data.parentEmail || null,
    });
    const response = await fetch(
      process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/signup",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          first_name: data.firstName,
          last_name: data.lastName,
          date_of_birth: data.dateOfBirth?.toISOString().split("T")[0],
          // Send date in 'YYYY-MM-DD' format
          parent_email: data.parentEmail || null,
        }),
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Signup error response:", errorData);

      // Handle specific error cases
      if (
        response.status === 400 &&
        errorData.detail ===
        "The user with this email already exists in the system"
      ) {
        throw new Error(
          "This email is already in use. Please try logging in, or resetting password if you forgot it."
        );
      } else if (response.status === 400) {
        throw new Error(
          errorData.detail || "Bad Request. Please check your input."
        );
      } else if (response.status === 422) {
        throw new Error("Validation Error: Please check your input fields");
      } else if (response.status === 502) {
        throw new Error("Bad Gateway: Server is unreachable. Try again later.");
      } else {
        throw new Error("Failed to sign up. Please try again.");
      }
    }

    return new Promise((resolve) => resolve({ success: true }));
  } catch (e: any) {
    if (e.message.includes("Failed to fetch")) {
      throw new Error(
        "Unable to connect to the server. Please check your internet connection and try again."
      );
    } else {
      throw new Error(e.message || "Something went wrong. Please try again.");
    }
  }
};

export function SignUpForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showParentEmailModal, setShowParentEmailModal] = useState(false);
  const [parentEmailInput, setParentEmailInput] = useState("");
  const [showConsentDialog, setShowConsentDialog] = useState(false);
  const router = useRouter();

  const form = useForm<FormData>({
    resolver: zodResolver(baseSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      dateOfBirth: null,
      password: "",
      confirmPassword: "",
      acceptTerms: false,
      parentEmail: "",
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    getValues,
  } = form;

  const password = watch("password")

  const signUpMutation = useMutation({
    mutationFn: signUpApi,
    onSuccess: () => {
      toast.success("Your account has been created successfully!");

      // Redirect to the sign-in page
      router.push("/sign-in");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const isUserUnder18 = (date: Date | null) => {
    if (!date) return false;
    const today = new Date();
    const birthDate = new Date(date);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age < 18;
  };

  const onSubmit = (data: FormData) => {
    // Check if user is under 18
    if (isUserUnder18(data.dateOfBirth)) {
      // Skip consent dialog and directly show parent email modal
      setShowParentEmailModal(true);
      return; // Stop here and don't submit yet
    } else {
      // User is 18+, proceed with signup
      signUpMutation.mutate(data);
    }
  };

  const handleParentEmailSubmit = () => {
    if (!parentEmailInput) {
      toast.error("Parent's email is required");
      return;
    }

    if (parentEmailInput === getValues("email")) {
      toast.error("Your parent's email can't be the same as yours.");
      return;
    }

    // Validate email format
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(parentEmailInput)) {
      toast.error("Please enter a valid email address for your parent");
      return;
    }

    // Update the form value first
    setValue("parentEmail", parentEmailInput);
    const formData = getValues();
    console.log("Submitting with parent email:", formData.parentEmail);
    setShowParentEmailModal(false);
    signUpMutation.mutate(formData);
  };

  const handleConsentConfirm = () => {
    setShowConsentDialog(false);

    // After consent is given, collect parent email for all users under 18
    setShowParentEmailModal(true);
  };

  const handleConsentCancel = () => {
    setShowConsentDialog(false);
  };

  return (
    <>
      <Card className="mx-auto w-full max-w-md shadow-none">
        <CardHeader className="space-y-6">
          <Logo />
          <h1 className="text-center text-2xl font-semibold">Sign up</h1>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Email
              </label>
              <Input
                type="email"
                placeholder="Enter your email"
                {...register("email", {
                  required: "Email is required",
                  setValueAs: (v) => v?.toLowerCase().trim(),
                  pattern: {
                    value: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
                    message: "Please enter a valid email address",
                  },
                })}
                onChange={(e) => {
                  const input = e.target;
                  input.value = input.value
                    .toLowerCase()
                    .replace(/[^a-z0-9@._%+-]/g, ""); // sanitize value

                  // Trigger react-hook-form to recognize the change
                  const event = new Event("input", { bubbles: true });
                  input.dispatchEvent(event);
                }}
              />

              {errors.email && (
                <p className="text-sm text-red-500">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                First Name
              </label>
              <Input
                {...register("firstName")}
                placeholder="Enter your first name"
                onChange={(e) => {
                  const value = e.target.value;
                  const cleanedValue = value.replace(/[^\p{L}'-]/gu, ""); // Keep allowed characters only
                  e.target.value = cleanedValue;
                }}
                maxLength={64}
              />
              {errors.firstName && (
                <p className="text-sm text-red-500">
                  {errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Last Name
              </label>
              <Input
                {...register("lastName")}
                placeholder="Enter your last name"
                onChange={(e) => {
                  const value = e.target.value;
                  const cleanedValue = value.replace(/[^\p{L}'-]/gu, ""); // Keep allowed characters only
                  e.target.value = cleanedValue;
                }}
                maxLength={64}
              />
              {errors.lastName && (
                <p className="text-sm text-red-500">
                  {errors.lastName.message}
                </p>
              )}
            </div>

            {/* Date of Birth */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Date of Birth
              </label>
              <DatePicker
                className="text-sm rounded-md"
                selectedDate={watch("dateOfBirth") ?? null}
                setDateFn={(date) => setValue("dateOfBirth", date)}
                startYear={new Date().getFullYear() - 100}
                endYear={new Date().getFullYear()}
              />
              {errors.dateOfBirth && (
                <p className="text-sm text-red-500">
                  {errors.dateOfBirth.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Password
              </label>
              <div className="relative">
                <Input
                  {...register("password")}
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              <ul className="space-y-1 text-sm pt-2">
                {passwordRequirements.map((item, i) => {
                  const isValid = item.test(password || "");
                  return (
                    <li
                      key={i}
                      className={`flex items-center gap-2 ${isValid ? "text-green-600" : "text-red-500"
                        }`}
                    >
                      {isValid ? <CheckCircle size={16} /> : <XCircle size={16} />}
                      {item.label}
                    </li>
                  );
                })}
              </ul>

              {errors.password && (
                <p className="text-sm text-red-500">{errors.password.message}</p>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Confirm Password
              </label>
              <div className="relative">
                <Input
                  {...register("confirmPassword")}
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm password"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              {errors.confirmPassword && (
                <p className="text-sm text-red-500">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {/* Terms Checkbox */}
            <div className="flex items-center space-x-2">
              <Checkbox
                id="acceptTerms"
                onCheckedChange={(checked) =>
                  setValue("acceptTerms", checked === true)
                }
              />
              <label
                htmlFor="acceptTerms"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                I accept the terms and conditions
              </label>
            </div>
            {errors.acceptTerms && (
              <p className="text-sm text-red-500">
                {errors.acceptTerms.message}
              </p>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={signUpMutation.isPending}
            >
              {signUpMutation.isPending ? (
                <Loader className="w-4 h-4" />
              ) : (
                "Get Started"
              )}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-background px-3 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <OAuthButtons />
        </CardContent>
        <CardFooter>
          <div className="mx-auto text-center w-full">
            <p className="text-sm text-muted-foreground">
              Already have an account?
            </p>
            <Link href="/sign-in" className="w-full">
              <Button variant="outline" className="mt-2 w-full">
                Sign in
              </Button>
            </Link>
          </div>
        </CardFooter>
      </Card>

      {/* Parent Email Modal */}
      <Dialog
        open={showParentEmailModal}
        onOpenChange={setShowParentEmailModal}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Parent's Email Needed</DialogTitle>
            <DialogDescription className="pt-2 md:pt-0">
              It looks like you're under 18. Please add your parent's email to
              continue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Parent's Email
              </label>
              <Input
                type="email"
                placeholder="Enter parent's email"
                value={parentEmailInput}
                onChange={(e) => setParentEmailInput(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowParentEmailModal(false);
                setParentEmailInput(""); // Reset the input when closing
              }}
            >
              Go Back
            </Button>
            <Button
              onClick={handleParentEmailSubmit}
              disabled={signUpMutation.isPending}
            >
              {signUpMutation.isPending ? (
                <Loader className="w-4 h-4" />
              ) : (
                "Proceed"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
