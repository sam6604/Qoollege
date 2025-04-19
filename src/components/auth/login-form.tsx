"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { login } from "@/app/(auth)/actions/auth-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Logo } from "@/components/logo";
import Loader from "@/components/ui/loader";
import toast from "react-hot-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { loginSchema, LoginFormValues } from "@/types/auth";
import OAuthButtons from "./oauth-buttons";

export function LoginForm() {
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const router = useRouter();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    try {
      const formData = new FormData();
      formData.append("action", "credentials");
      formData.append("email", data.email);
      formData.append("password", data.password);
      const result = await login(formData);

      if (result?.error) {
        // toast({
        //   title: "Login Failed",
        //   description: result.error || "Invalid credentials",
        //   variant: "destructive",
        // })
        toast.error(result.error);
        setError(result.error);
        return;
      }

      toast.success("You have been logged in successfully.");

      router.push("/"); // Redirect after successful login
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <Card className="mx-auto w-full max-w-md shadow-none">
      <CardHeader className="space-y-6">
        <Logo />
        <h1 className="text-center text-2xl font-semibold">Sign in</h1>
      </CardHeader>
      <CardContent className="space-y-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Enter email"
                      {...field}
                      onChange={(e) => {
                        const cleaned = e.target.value
                          .toLowerCase()                
                          .trim()                       
                          .replace(/[^a-z0-9@.]/g, ""); 

                        field.onChange(cleaned); 
                      }}
                      value={field.value}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter Password"
                        {...field}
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
                        <span className="sr-only">
                          {showPassword ? "Hide password" : "Show password"}
                        </span>
                      </Button>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {error && <div className="text-red-500 text-sm mt-2">{error}</div>}
            <div className="text-right">
              <Link href="/forgot-password">
                <Button
                  variant="link"
                  type="button"
                  onClick={(e) => e.preventDefault()}
                  className="h-auto p-0"
                >
                  Forgot Password?
                </Button>
              </Link>
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? (
                <Loader className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              {form.formState.isSubmitting ? "Logging in..." : "Login"}
            </Button>
          </form>
        </Form>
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
        {/* @ts-ignore */}
        <OAuthButtons />
      </CardContent>
      <CardFooter>
        <div className="mx-auto text-center w-full">
          <p className="text-sm text-muted-foreground">New to Qoollege?</p>
          <Link href="/sign-up" className="w-full">
            <Button variant="outline" className="mt-2 w-full">
              Create Account
            </Button>
          </Link>
        </div>
      </CardFooter>
    </Card>
  );
}
