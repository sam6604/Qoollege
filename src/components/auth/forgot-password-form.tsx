"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Logo } from "@/components/logo";
import Loader from "@/components/ui/loader";
import { forgotPasswordSchema, ForgotPasswordFormData } from "@/types/auth";
import toast from "react-hot-toast";

const simulatePasswordReset = async (email: string): Promise<void> => {
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL +
    `/api/v1/password-recovery/${encodeURIComponent(
      email.toLocaleLowerCase()
    )}`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error("Failed to send reset instructions. Please try again.");
  }

  return Promise.resolve();
};

export function ForgotPasswordForm() {
  const [isSuccess, setIsSuccess] = useState(false);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (data: ForgotPasswordFormData) =>
      simulatePasswordReset(data.email),
    onSuccess: () => {
      setIsSuccess(true);
      toast.success(
        "Password reset instructions have been sent to your email."
      );
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const onSubmit = (data: ForgotPasswordFormData) => {
    mutation.mutate(data);
  };

  return (
    <div className={cn("flex flex-col gap-6")}>
      <Card>
        <CardHeader className="text-center">
          <Logo />
          <CardTitle className="text-2xl ">Forgot Password</CardTitle>
          <CardDescription>
            No worries, simply put in your email and we'll send you further
            instructions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSuccess ? (
            <p className="text-center text-green-800 bg-green-100 py-2 rounded-md px-2">
              Please check your email for password reset instructions.
            </p>
          ) : (
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your email" {...field} />
                      </FormControl>
                      <div className="flex justify-end">
                        <Link
                          href="/forgot-email"
                          className="text-sm text-primary hover:underline"
                        >
                          Forgot Email?
                        </Link>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? <Loader /> : "Continue"}
                </Button>
                <Link href="/sign-in" className="block w-full">
                  <Button variant="outline" className="w-full">
                    Go back to sign in
                  </Button>
                </Link>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
