'use client'

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AlertCircle, Eye, EyeOff, CircleCheck } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { VarsityLogo } from "@/components/varsity-logo"
import Loader from "@/components/ui/loader"
import { useToast } from "@/hooks/use-toast"
import { resetPasswordSchema, ResetPasswordFormData } from "@/types/auth"
import { Suspense } from 'react'


const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL + "/api/v1"

function ResetPassword() {
  const { toast } = useToast()
  const [isSuccess, setIsSuccess] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const searchParams = useSearchParams()
  const token2 = searchParams.get("token")

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const mutation = useMutation({
    mutationFn: async (data: ResetPasswordFormData) => {
      const payload = {
        token: token2?.replace(/^"|"$/g, ""),
        new_password: data.password,
      };
    
      
    
      const response = await fetch(`${API_BASE_URL}/reset-password/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
    
      
    
      if (!response.ok) {
        const errorData = await response.json();
        
        throw new Error(errorData.message || "Failed to reset password.");
      }
    
      return response.json();
    },
    
    onSuccess: () => {
      setIsSuccess(true)
      toast({
        title: "Success",
        description: "Your password has been reset successfully.",
      })
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reset password.",
        variant: "destructive",
      })
    },
  })

  const onSubmit = (data: ResetPasswordFormData) => {
    mutation.mutate(data)
  }

  if (!token2) {
    return (
      <Card className="mx-auto w-full max-w-md">
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <AlertCircle className="h-10 w-10 text-red-500" />
            <p className="text-lg font-semibold">Invalid or missing reset link</p>
            <p>Please provide a valid reset link or request a new one.</p>
            <Link href="/forgot-password">
              <Button variant="link">Go to Forgot Password</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={cn("flex flex-col gap-6")}>
      <Card>
        <CardHeader className="text-center">
          <VarsityLogo />
          {!isSuccess && <CardTitle className="text-2xl">Reset Password</CardTitle>}
          {!isSuccess && <CardDescription>Enter your new password below.</CardDescription>}
        </CardHeader>
        <CardContent>
          {isSuccess ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <CircleCheck className="size-16 text-primary" />
              <p>Your password has been reset successfully.</p>
              <Link href="/sign-in" className="mt-4">
                <Button className="w-full">Back to Sign In</Button>
              </Link>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="Enter your new password"
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                            onClick={() => setShowPassword(!showPassword)}
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm New Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Confirm your new password"
                            {...field}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          >
                            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={mutation.isPending}>
                  {mutation.isPending ? <Loader /> : "Reset Password"}
                </Button>
                <Link href="/sign-in" className="block w-full">
                  <Button variant="outline" className="w-full">Back to Sign In</Button>
                </Link>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function ResetPasswordForm() {
  return (
    <Suspense fallback={<Loader />}>
      <ResetPassword />
    </Suspense>
  )
}