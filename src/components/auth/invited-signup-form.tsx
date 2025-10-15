"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { CheckCircle, XCircle, Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Logo } from "@/components/logo";
import Loader from "@/components/ui/loader";
import toast from "react-hot-toast";
import { authClient } from "@/lib/auth-client";
import { acceptInvitation } from "@/lib/actions/linked-accounts";

// Simplified schema for invited users - no dateOfBirth or parentEmail required
const invitedSignUpSchema = z
  .object({
    email: z.string().email("Please enter a valid email address"),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

type InvitedSignUpFormData = z.infer<typeof invitedSignUpSchema>;

const passwordRequirements = [
  { label: "At least 8 characters", test: (val: string) => val.length >= 8 },
  { label: "One uppercase letter", test: (val: string) => /[A-Z]/.test(val) },
  { label: "One lowercase letter", test: (val: string) => /[a-z]/.test(val) },
  { label: "One number", test: (val: string) => /[0-9]/.test(val) },
];

interface InvitedSignUpFormProps {
  token: string;
  inviterName: string;
  inviteeEmail: string;
  inviteeName: string;
}

export function InvitedSignUpForm({
  token,
  inviterName,
  inviteeEmail,
  inviteeName,
}: InvitedSignUpFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const router = useRouter();

  const form = useForm<InvitedSignUpFormData>({
    resolver: zodResolver(invitedSignUpSchema),
    defaultValues: {
      email: inviteeEmail,
      firstName: inviteeName.split(" ")[0] || "",
      lastName: inviteeName.split(" ").slice(1).join(" ") || "",
      password: "",
      confirmPassword: "",
    },
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = form;

  const password = watch("password");

  const mutation = useMutation({
    mutationFn: async (data: InvitedSignUpFormData) => {
      // Sign up the user
      // The onSignUp callback will check for pending invitations and skip STUDENT role/welcome email
      const result = await authClient.signUp.email({
        email: data.email,
        password: data.password,
        name: `${data.firstName} ${data.lastName}`.trim(),
        firstName: data.firstName,
        lastName: data.lastName,
      } as any);

      if (result.error) {
        if (result.error.message?.includes("already exists")) {
          throw new Error(
            "This email is already in use. Please try logging in instead."
          );
        } else {
          throw new Error(
            result.error.message || "Failed to sign up. Please try again."
          );
        }
      }

      // Get the newly created user's ID from the session
      // The signUp should automatically create a session
      const session = await authClient.getSession();
      if (!session?.data?.user?.id) {
        throw new Error("Failed to create user session");
      }

      // Accept the invitation and link accounts
      const acceptResult = await acceptInvitation({
        token,
        userId: session.data.user.id,
      });

      if (!acceptResult.success || !("data" in acceptResult)) {
        throw new Error(
          ("error" in acceptResult && acceptResult.error) ||
            "Failed to link accounts. Please contact support."
        );
      }

      return { success: true };
    },
    onSuccess: () => {
      toast.success("Account created successfully! Welcome to Qoollege.");
      router.push("/?login=true");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: InvitedSignUpFormData) => {
    mutation.mutate(data);
  };

  return (
    <Card className="w-full max-w-md shadow-lg">
      <CardHeader className="pb-4">
        <div className="flex justify-center mb-4">
          <Logo />
        </div>
        <h1 className="text-2xl font-bold text-center">
          Complete Your Account
        </h1>
        <p className="text-sm text-muted-foreground text-center">
          Create your account to access {inviterName}'s college prep journey
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="firstName" className="text-sm font-medium">
                First Name
              </label>
              <Input
                id="firstName"
                placeholder="John"
                {...register("firstName")}
                className={errors.firstName ? "border-destructive" : ""}
              />
              {errors.firstName && (
                <p className="text-xs text-destructive">
                  {errors.firstName.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="lastName" className="text-sm font-medium">
                Last Name
              </label>
              <Input
                id="lastName"
                placeholder="Doe"
                {...register("lastName")}
                className={errors.lastName ? "border-destructive" : ""}
              />
              {errors.lastName && (
                <p className="text-xs text-destructive">
                  {errors.lastName.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <Input
              id="email"
              type="email"
              placeholder="john.doe@example.com"
              {...register("email")}
              className={errors.email ? "border-destructive" : ""}
              disabled
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium">
              Password
            </label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                {...register("password")}
                className={errors.password ? "border-destructive" : ""}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}

            {/* Password requirements */}
            {password && (
              <div className="space-y-1 mt-2">
                {passwordRequirements.map((req, index) => {
                  const isMet = req.test(password);
                  return (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-xs"
                    >
                      {isMet ? (
                        <CheckCircle className="h-3 w-3 text-green-500" />
                      ) : (
                        <XCircle className="h-3 w-3 text-muted-foreground" />
                      )}
                      <span
                        className={
                          isMet ? "text-green-600" : "text-muted-foreground"
                        }
                      >
                        {req.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="confirmPassword" className="text-sm font-medium">
              Confirm Password
            </label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm your password"
                {...register("confirmPassword")}
                className={errors.confirmPassword ? "border-destructive" : ""}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <Loader className="mr-2 h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              "Create Account"
            )}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col space-y-4">
        <div className="text-sm text-center text-muted-foreground">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-primary hover:underline">
            Sign in
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
