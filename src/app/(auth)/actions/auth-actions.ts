"use server";

import { signIn, signOut } from "@/auth";
import { AuthError } from "next-auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";

// Define a type for the login result
interface LoginResult {
  error?: string;
  success?: boolean;
}

export async function login(formData: FormData): Promise<LoginResult> {
  const action = formData.get("action");

  if (action === "google" || action === "apple") {
    try {
      await signIn(action, { redirectTo: "/?login=true" });
      // This line won't be reached if signIn redirects successfully
      return { success: true };
    } catch (error) {
      if (isRedirectError(error)) {
        // This is expected - Next.js will handle the redirect
        throw error;
      }

      // Extract a meaningful error message if possible
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Authentication with provider failed";

      console.error("Social login error:", errorMessage);
      return { error: errorMessage };
    }
  } else if (action === "credentials") {
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    if (!email || !password) {
      return { error: "Email and password are required", success: false };
    }

    try {
      // Use a try-catch block to handle authentication errors
      await signIn("credentials", {
        email,
        password,
        redirect: true,
        redirectTo: "/?login=true",
      });

      // If we reach here, it means the redirect didn't happen
      // which likely means there was an error but it wasn't thrown
      return { error: "Authentication failed", success: false };
    } catch (error) {
      // Check if it's a redirect error (which is expected for successful auth)
      if (isRedirectError(error)) {
        throw error; // Let Next.js handle the redirect
      }

      // Handle AuthError specifically
      if (error instanceof AuthError) {
        // Extract the specific error type from AuthError
        switch (error.type) {
          case "CredentialsSignin":
            return { error: "Invalid email or password", success: false };
          case "OAuthAccountNotLinked":
            return {
              error: "Email already used with a different provider",
              success: false,
            };
          default:
            return {
              error: error.message || "Authentication failed",
              success: false,
            };
        }
      }

      // For other errors, log and return a generic message
      console.error("Credentials login error:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred during login";

      return { error: errorMessage, success: false };
    }
  }

  // If we get here, the action was invalid
  return { error: "Invalid login method", success: false };
}

export async function logout() {
  await signOut({
    redirectTo: "/sign-in",
  });
}
