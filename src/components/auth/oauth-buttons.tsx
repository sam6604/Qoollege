import { login } from "@/app/(auth)/actions/auth-actions";
import { Button } from "@/components/ui/button";
import GoogleIcon from "@/components/icons/google";
import AppleIcon from "@/components/icons/apple";

export default function OAuthButtons() {
  return (
    // @ts-ignore
    <form action={login} className="grid gap-4">
      <Button
        variant="outline"
        className="w-full [&_svg]:size-8 bg-black text-white hover:bg-black/80 hover:text-white  hover:drop-shadow-lg transition-all duration-200"
        type="submit"
        name="action"
        value="google"
      >
        <GoogleIcon />
        Google
      </Button>
      {/* <Button 
          variant="outline" 
          className="w-full [&_svg]:size-5 bg-black text-white hover:bg-black/80 hover:text-white  hover:drop-shadow-lg transition-all duration-200" 
          type='submit' 
          name='action' 
          value='apple'
        >
          <AppleIcon />
          Apple
        </Button> */}
    </form>
  );
}
