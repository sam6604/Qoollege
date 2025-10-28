import Image from "next/image";
import { Card } from "@/components/ui/card";

interface WelcomeMessageProps {
  userName?: string;
}

export const WelcomeMessage = ({ userName }: WelcomeMessageProps) => (
  <div className="flex items-start gap-3 mb-4">
    <div className="shrink-0 w-10 h-10 rounded-full overflow-hidden shadow-md">
      <Image
        src="/Ollie-logo1.png"
        alt="Ollie"
        width={40}
        height={40}
        className="w-full h-full object-cover"
      />
    </div>
    <Card className="p-4 max-w-md bg-muted/50 border border-border">
      <div className="text-sm">
        <p className="font-medium text-foreground mb-2">
          👋 Hey {userName || "there"}! I'm Ollie, your college advisor!
        </p>
        <p className="text-muted-foreground text-xs leading-relaxed">
          I'm here to help you discover amazing universities, explore programs,
          and plan your college journey. Ask me about specific schools, or let
          me recommend some perfect matches for you!
        </p>
      </div>
    </Card>
  </div>
);
