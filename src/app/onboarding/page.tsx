import { redirect } from "next/navigation";
import { auth } from "@/auth";
import OnboardingClient from "./onboarding-client";
import { SidebarProvider } from "@/components/ui/sidebar";
import { fetchWithAuth } from "@/lib/api";
import { User } from "@/types/user";

// Error page component for user-friendly error display
function OnboardingErrorPage({
  title,
  message,
  actionText = "Try Again",
  actionHref = "/sign-in",
}: {
  title: string
  message: string
  actionText?: string
  actionHref?: string
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white shadow-lg rounded-lg p-8 text-center">
        <div className="mb-6">
          <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
            <svg
              className="h-6 w-6 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth="1.5"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
              />
            </svg>
          </div>
        </div>
        <h1 className="text-xl font-semibold text-gray-900 mb-4">{title}</h1>
        <p className="text-gray-600 mb-6">{message}</p>
        <a
          href={actionHref}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
        >
          {actionText}
        </a>
      </div>
    </div>
  )
}



export default async function OnboardingPage() {
  const session = await auth();

  if (!session) {
    redirect("/sign-in");
  }
  if (
    session.user.roles.includes("COUNSELOR") 
  ) {
    redirect("/counselor");
  }

  let response;
  try {
    // Only the fetch operation is in this try block
    response = await fetchWithAuth(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/me`,
      {
        method: "GET",
      },
      session.backendToken,
    )
  } catch (fetchError) {
    // This catch block ONLY handles network errors (not HTTP status errors)
    console.error("Network error during fetch:", fetchError)
    return (
      <OnboardingErrorPage
        title="Connection Problem"
        message="We're having trouble connecting to our servers. Please check your internet connection and try again."
        actionText="Try Again"
        actionHref="/onboarding"
      />
    )
  }

  // Handle HTTP status errors (separate from network errors)
  if (!response.ok) {
    const status = response.status
    console.error(`HTTP error: ${status}`)

    switch (status) {
      case 401:
        // Unauthorized - token expired or invalid
        redirect("/sign-in")
        break

      case 403:
        // Forbidden - user doesn't have permission
        return (
          <OnboardingErrorPage
            title="Access Denied"
            message="You don't have permission to access the onboarding process. Please contact support if you believe this is an error."
            actionText="Back to Sign In"
            actionHref="/sign-in"
          />
        )

      case 404:
        // User not found
        return (
          <OnboardingErrorPage
            title="Account Not Found"
            message="We couldn't find your account information. Please try signing in again or contact support for assistance."
            actionText="Sign In Again"
            actionHref="/sign-in"
          />
        )

      case 429:
        // Rate limited
        return (
          <OnboardingErrorPage
            title="Too Many Requests"
            message="We're experiencing high traffic right now. Please wait a moment and try again."
            actionText="Try Again"
            actionHref="/onboarding"
          />
        )

      case 500:
        return (
          <OnboardingErrorPage
            title="Server Error"
            message="Our server encountered an error while processing your request. Our team has been notified and is working to resolve this issue."
            actionText="Try Again"
            actionHref="/onboarding"
          />
        )

      case 502:
      case 503:
      case 504:
        // Other server errors
        return (
          <OnboardingErrorPage
            title="Service Temporarily Unavailable"
            message="We're experiencing technical difficulties. Our team has been notified and is working to resolve this issue. Please try again in a few minutes."
            actionText="Try Again"
            actionHref="/onboarding"
          />
        )

      default:
        // Generic error for other status codes
        return (
          <OnboardingErrorPage
            title="Something Went Wrong"
            message="We encountered an unexpected issue while loading your onboarding information. Please try again or contact support if the problem persists."
            actionText="Try Again"
            actionHref="/onboarding"
          />
        )
    }
  }

  // Parse JSON response
  let basicDetails
  try {
    basicDetails = await response.json()
  } catch (parseError) {
    console.error("Failed to parse response JSON:", parseError)
    return (
      <OnboardingErrorPage
        title="Data Processing Error"
        message="We received your information but encountered an issue processing it. Please try refreshing the page or contact support if the problem continues."
        actionText="Try Again"
        actionHref="/onboarding"
      />
    )
  }

    // Validate that we received the expected data structure
    if (!basicDetails || typeof basicDetails !== "object") {
      return (
        <OnboardingErrorPage
          title="Invalid Response"
          message="We received an unexpected response from our servers. Please try again or contact support if this issue persists."
          actionText="Try Again"
          actionHref="/onboarding"
        />
      )
    }

    if (
      basicDetails.state === "completed"
      // basicDetails.is_superuser ||
      // session.user.roles.includes("STAFF")
    ) {
      redirect("/")
    }

    // TODO: send result to onboarding client, set up a zustand store for the state, fetch the data from the store in the individual step components.

    // no need to separately fetch data for basic-info. it's already in the user object.

    // each component will then send an API request to the server to save the data, and also update the state in the store.

    // when each component loads, it will pull data from the store, and simultaneously send a request to the server to fetch the latest data.

    // if(result.state === null || result.state === "" || result.state === "basic-info") {
    // {

    // }

    return (
      <SidebarProvider sidebarWidth="20rem" className="p-0">
        {/* <OnboardingClient user={{
        access_token: "test",
        firstName: "John", 
        lastName: "Doe",
        email: "john.doe@example.com",
        sub: "1234567890",
        id: "1234567890",
        name: "John Doe",
      token_type: "Bearer",
      }} /> */}
        <OnboardingClient user={session.user} basicDetails={basicDetails} />
      </SidebarProvider>
    )
  
}
