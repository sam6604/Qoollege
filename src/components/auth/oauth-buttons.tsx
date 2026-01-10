import { Button } from "@/components/ui/button";
import GoogleIcon from "@/components/icons/google";
import AppleIcon from "@/components/icons/apple";
import { authClient } from "@/lib/auth-client";
import toast from "react-hot-toast";
import { useSearchParams } from "next/navigation";
import { getSafeRedirectUrl } from "@/lib/redirect";

export default function OAuthButtons() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");

  const handleGoogleLogin = async () => {
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: getSafeRedirectUrl(redirect, "/"), // Redirect to dashboard after successful login
      });
    } catch (error) {
      console.error("Google login error:", error);
      toast.error("Failed to sign in with Google");
    }
  };

  return (
    <div className="grid gap-4">
      <Button
        variant="outline"
        className=" text-xs w-full [&_svg]:size-6 gap-0 bg-black dark:bg-white/10 border border-border text-white hover:bg-black/80 hover:text-white  hover:drop-shadow-lg transition-all duration-200"
        onClick={handleGoogleLogin}
        type="button"
      >
        <GoogleIcon /> Continue with Google
      </Button>
      {/* <Button
          variant="outline"
          className="w-full [&_svg]:size-5 bg-black text-white hover:bg-black/80 hover:text-white  hover:drop-shadow-lg transition-all duration-200"
          onClick={handleAppleLogin}
          type="button"
        >
          <AppleIcon />
          Apple
        </Button> */}
    </div>
  );
}
