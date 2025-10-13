import { validateInvitationToken } from "@/lib/actions/linked-accounts";
import { InvitedSignUpForm } from "@/components/auth/invited-signup-form";
import { AuthSlider } from "@/components/auth/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";

export default async function InvitedSignUpPage({
  searchParams,
}: {
  searchParams: { token?: string };
}) {
  const token = searchParams.token;

  if (!token) {
    return (
      <div className="grid min-h-screen lg:grid-cols-2">
        <AuthSlider />
        <main className="bg-background">
          <ScrollArea className="h-screen">
            <div className="flex flex-col items-center justify-center py-8 w-11/12 mx-auto min-h-screen">
              <Alert className="max-w-md w-full border-red-200 bg-red-50/80">
                <XCircle className="h-5 w-5 text-red-600" />
                <AlertTitle className="text-red-700 font-medium">
                  Invalid Invitation
                </AlertTitle>
                <AlertDescription className="mt-1 text-red-600">
                  No invitation token provided. Please check your invitation
                  email and click the link provided.
                </AlertDescription>
              </Alert>
              <Link
                href="/sign-up"
                className="mt-6 text-primary underline text-sm"
              >
                Or sign up with a regular account
              </Link>
            </div>
          </ScrollArea>
        </main>
      </div>
    );
  }

  // Validate the invitation token
  const result = await validateInvitationToken(token);

  if (!result.success || !result.data) {
    const errorMessage =
      result.error || "This invitation is invalid or has expired.";

    return (
      <div className="grid min-h-screen lg:grid-cols-2">
        <AuthSlider />
        <main className="bg-background">
          <ScrollArea className="h-screen">
            <div className="flex flex-col items-center justify-center py-8 w-11/12 mx-auto min-h-screen">
              <Alert className="max-w-md w-full border-red-200 bg-red-50/80">
                <XCircle className="h-5 w-5 text-red-600" />
                <AlertTitle className="text-red-700 font-medium">
                  Invitation Error
                </AlertTitle>
                <AlertDescription className="mt-1 text-red-600">
                  {errorMessage}
                </AlertDescription>
              </Alert>
              <Link
                href="/sign-up"
                className="mt-6 text-primary underline text-sm"
              >
                Sign up with a regular account instead
              </Link>
            </div>
          </ScrollArea>
        </main>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSlider />
      <main className="bg-background">
        <ScrollArea className="h-screen">
          <div className="flex flex-col items-center justify-center py-8 w-11/12 mx-auto min-h-screen">
            <Alert className="max-w-md w-full border-green-200 bg-green-50/80 mb-6">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <AlertTitle className="text-green-700 font-medium">
                You've Been Invited!
              </AlertTitle>
              <AlertDescription className="mt-1 text-green-600">
                You are signing up with a linked account to{" "}
                <strong>{result.data.inviterName}</strong>. You'll have
                read-only access to their college preparation progress.
              </AlertDescription>
            </Alert>

            <InvitedSignUpForm
              token={token}
              inviterName={result.data.inviterName}
              inviteeEmail={result.data.inviteeEmail}
              inviteeName={result.data.inviteeName || ""}
            />
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
