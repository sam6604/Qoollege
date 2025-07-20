import { SignUpForm } from "@/components/auth/signup-form";
import { AuthSlider } from "@/components/auth/slider";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

export default function SignupPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSlider />
      <main className="bg-gradient-to-br from-blue-50 to-white">
        <ScrollArea className="h-screen">
          <div className="flex flex-col items-center justify-center py-8 w-11/12 mx-auto min-h-screen">
            <Alert className="flex items-center justify-between flex-wrap gap-2 mb-6 max-w-md w-full border-blue-200 bg-blue-50/80 shadow-sm">
              <div>
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-blue-600" />
                  <AlertTitle className="text-blue-700 font-medium">
                  We're Expanding!{" "}
                  </AlertTitle>
                </div>
                <AlertDescription className="mt-1 text-blue-600">
                Qoollege now supports all institutions in Florida, California, Illinois, and Pennsylvania, plus the nation's Top Universities, including the Ivy League & Ivy Plus. More states are on the way!"  This means that Qoollege now covers key states and the nation's most selective universities. Your journey to the perfect college starts here. Nationwide expansion continues!
                </AlertDescription>
              </div>
            </Alert>

            <SignUpForm />
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
