"use client";

import { useRouter } from "next/navigation"; // Import useRouter
import { useState } from "react";
import Link from "next/link";
import { CheckCircle, XCircle, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";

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
import { baseSchema, FormData, calculateAge } from "@/types/auth";
import OAuthButtons from "./oauth-buttons";
import toast from "react-hot-toast";
import posthog from "posthog-js";
import { authClient } from "@/lib/auth-client";
import { handlePostSignup } from "@/lib/actions/post-signup";
import { getSafeRedirectUrl } from "@/lib/redirect";

const passwordRequirements = [
  { label: "At least 8 characters", test: (val: string) => val.length >= 8 },
  { label: "One uppercase letter", test: (val: string) => /[A-Z]/.test(val) },
  { label: "One lowercase letter", test: (val: string) => /[a-z]/.test(val) },
  { label: "One number", test: (val: string) => /[0-9]/.test(val) },
];

// Better-auth signup API function
const signUpApi = async (
  data: FormData
): Promise<{ success: boolean } | any> => {
  try {
    // Type assertion for custom fields defined in auth config
    const result = await authClient.signUp.email({
      email: data.email,
      password: data.password,
      name: `${data.firstName} ${data.lastName}`.trim(),
      firstName: data.firstName,
      lastName: data.lastName,
      dateOfBirth: data.dateOfBirth?.toISOString().split("T")[0],
      parentEmail: data.parentEmail || undefined,
      state: data.state || "",
    } as any);

    if (result.error) {
      // Handle better-auth specific errors
      if (result.error.message?.includes("already exists")) {
        throw new Error(
          "This email is already in use. Please try logging in, or resetting password if you forgot it."
        );
      } else {
        throw new Error(
          result.error.message || "Failed to sign up. Please try again."
        );
      }
    }

    // Get the newly created user's session to get their ID
    const session = await authClient.getSession();
    if (session?.data?.user) {
      // Handle post-signup actions (assign STUDENT role, send welcome email, invite parent)
      await handlePostSignup({
        userId: session.data.user.id,
        email: session.data.user.email,
        firstName: data.firstName,
        name: session.data.user.name || undefined,
        parentEmail: data.parentEmail,
      });
    }

    return { success: true };
  } catch (e: any) {
    throw new Error(e.message || "Something went wrong. Please try again.");
  }
};

export function SignUpForm() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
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
      state: "",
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

  const password = watch("password");

  const signUpMutation = useMutation({
    mutationFn: signUpApi,
    onSuccess: () => {
      toast.success("Your account has been created successfully!");

      // Redirect to the sign-in page with isNewUser flag
      const redirectUrl = getSafeRedirectUrl(redirect);
      const params = new URLSearchParams({ isNewUser: "true" });
      if (redirect) params.set("redirect", redirect);
      router.push(`/sign-in?${params.toString()}`);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: FormData) => {
    // Submit the form - validation is handled by Zod schema
    signUpMutation.mutate(data);
  };

  return (
    <>
      <Card className="mx-auto w-full max-w-md shadow-none">
        <CardHeader className="space-y-6">
          <Logo />
          <h1 className="text-center text-2xl font-semibold">Sign up</h1>
        </CardHeader>
        <CardContent className="space-y-4">
          <OAuthButtons />

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <Separator />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-background px-3 text-muted-foreground">
                OR
              </span>
            </div>
          </div>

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

            {/* Parent Email */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">
                Parent's Email
                {watch("dateOfBirth") &&
                  calculateAge(watch("dateOfBirth")!) < 18 && (
                    <span className="text-red-500"> *</span>
                  )}
                {watch("dateOfBirth") &&
                  calculateAge(watch("dateOfBirth")!) >= 18 && (
                    <span className="text-xs text-muted-foreground ml-1">
                      (Optional)
                    </span>
                  )}
              </label>
              <Input
                type="email"
                placeholder="Enter parent's email"
                {...register("parentEmail", {
                  setValueAs: (v) => v?.toLowerCase().trim() || undefined,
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
              {errors.parentEmail && (
                <p className="text-sm text-red-500">
                  {errors.parentEmail.message}
                </p>
              )}
              {watch("dateOfBirth") &&
                calculateAge(watch("dateOfBirth")!) < 18 && (
                  <p className="text-xs text-muted-foreground">
                    Required for users under 18. Your parent will receive an
                    invitation to view your progress.
                  </p>
                )}
              {watch("dateOfBirth") &&
                calculateAge(watch("dateOfBirth")!) >= 18 && (
                  <p className="text-xs text-muted-foreground">
                    If provided, your parent will receive an invitation to view
                    your progress.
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
              <ul className="space-y-1 text-sm pt-2 grid md:grid-cols-2 grid-cols-1">
                {passwordRequirements.map((item, i) => {
                  const isValid = item.test(password || "");
                  return (
                    <li
                      key={i}
                      className={`flex items-center gap-2 ${
                        isValid ? "text-green-600" : "text-red-500"
                      }`}
                    >
                      {isValid ? (
                        <CheckCircle size={16} />
                      ) : (
                        <XCircle size={16} />
                      )}
                      {item.label}
                    </li>
                  );
                })}
              </ul>

              {errors.password && (
                <p className="text-sm text-red-500">
                  {errors.password.message}
                </p>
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
        </CardContent>
        <CardFooter>
          <div className="mx-auto text-center w-full">
            <p className="text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link href="/sign-in" className="w-full text-primary underline">
                Sign in
              </Link>
            </p>
          </div>
        </CardFooter>
      </Card>
    </>
  );
}
