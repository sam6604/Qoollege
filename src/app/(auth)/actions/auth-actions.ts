"use server"

import { signIn, signOut } from "@/auth"
import { AuthError } from "next-auth"
import { isRedirectError } from "next/dist/client/components/redirect-error"
import { redirect } from "next/navigation"
// import { redirect } from "next/navigation";

export async function login(formData: FormData) {
  const action = formData.get("action")


  if (action === "google" || action === "apple") {
    try {
      
      await signIn(action, { redirectTo: "/" })
    } catch (error) {
      if (isRedirectError(error)) {
        console.error("Redirect error!: ", error)
        throw error
      }
      redirect(`/login?error=credentials`)
    }
  } else if (action === "credentials") {
    const email = formData.get("email") as string
    const password = formData.get("password") as string

    try {
      const result = await signIn("credentials", {
        // username: email,
        email: email,
        password: password,
        redirect: false,
      })

      if (result?.error) {
        return { error: "Invalid credentials" }
      }

      redirect("/")
    } catch (error) {
      if (isRedirectError(error)) {
        throw error
      }
      return { error: "An unexpected error occurred" }
    }
  }
}

export async function logout(formData: FormData) {
  await signOut({
    redirectTo: "/sign-in",
  })
}

