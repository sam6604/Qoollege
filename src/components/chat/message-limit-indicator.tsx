import { Crown, Sparkles } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card } from "../ui/card";

interface MessageLimitIndicatorProps {
  currentMessages: number;
  maxMessages: number;
  isLimitExceeded: boolean;
  onUpgradeClick: () => void;
}

export const MessageLimitIndicator = ({
  currentMessages,
  maxMessages,
  isLimitExceeded,
  onUpgradeClick,
}: MessageLimitIndicatorProps) => {
  const remainingMessages = Math.max(0, maxMessages - currentMessages);
  const progressPercentage = Math.min(
    100,
    (currentMessages / maxMessages) * 100
  );

  if (isLimitExceeded) {
    return (
      <Alert className="mb-4">
        <Crown className="h-4 w-4 text-amber-600" />
        <AlertTitle className="text-foreground">
          Message Limit Reached
        </AlertTitle>
        <AlertDescription className="text-muted-foreground">
          <div className="space-y-3">
            <p className="text-sm">
              You've used all {maxMessages} free messages.
            </p>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <Progress value={100} className="h-2" />
              </div>
              <span className="text-xs font-medium">
                {maxMessages}/{maxMessages}
              </span>
            </div>
            <Button
              onClick={onUpgradeClick}
              className="bg-main hover:bg-main/90 text-white font-medium"
              size="sm"
            >
              <Crown className="h-4 w-4 mr-2" />
              Upgrade to keep chatting
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="mb-4 bg-card">
      <Sparkles className="h-4 w-4 text-primary" />
      <AlertTitle className="text-foreground">Free Plan</AlertTitle>
      <AlertDescription className="text-muted-foreground">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span>{remainingMessages} messages remaining</span>
            <span className="font-medium">
              {currentMessages}/{maxMessages}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Progress value={progressPercentage} className="h-2" />
            </div>
            <span className="text-xs font-medium">
              {Math.round(progressPercentage)}%
            </span>
          </div>
          <div className="flex items-center justify-end">
            <Button
              onClick={onUpgradeClick}
              variant="outline"
              size="sm"
              className="hover:bg-accent"
            >
              <Crown className="h-3 w-3 mr-1" />
              Upgrade
            </Button>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  );
};
