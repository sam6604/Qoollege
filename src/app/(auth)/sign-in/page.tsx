import { AuthSlider } from "@/components/auth/slider";
import { LoginForm } from "@/components/auth/login-form";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSlider />
      <main className=" bg-gradient-to-br from-blue-50 to-white">
        <ScrollArea className="h-screen">
          <div className="flex flex-col items-center justify-center py-8 w-11/12 mx-auto min-h-screen">
            <Alert className="flex items-center justify-between flex-wrap gap-2 mb-6 max-w-md w-full border-blue-200 bg-blue-50/80 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-blue-600" />
                  <AlertTitle className="text-blue-700 font-medium">
                    Quick heads up!
                  </AlertTitle>
                </div>
                <AlertDescription className="mt-1 text-blue-600">
                  Our journey begins in Florida! Qoollege is now live for all Florida institutions, with nationwide expansion coming soon.
                </AlertDescription>
              </div>
            </Alert>

            <LoginForm />
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
