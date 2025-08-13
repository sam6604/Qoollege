"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles, BookOpen, PenTool, Target } from "lucide-react";

interface LoadingAnimationProps {
  size?: "sm" | "md" | "lg";
  messages?: string[];
  showIcon?: boolean;
}

const defaultMessages = [
  "Looking for Essays / PIQs",
  "Analyzing requirements",
  "Gathering insights",
  "All set, we have found some great options!",
];

const submissionMessages = [
  "Crafting your essay magic ✨",
  "Analyzing your responses",
  "Generating personalized drafts",
  "Polishing your story",
  "Almost ready!",
];

export default function LoadingAnimation({
  size = "md",
  messages = defaultMessages,
  showIcon = true,
}: LoadingAnimationProps) {
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    if (currentMessageIndex >= messages.length - 1) return;
  
    const interval = setInterval(() => {
      setIsVisible(false);
      setTimeout(() => {
        setCurrentMessageIndex((prev) => prev + 1);
        setIsVisible(true);
      }, 200);
    }, 2000);
  
    return () => clearInterval(interval);
  }, [currentMessageIndex, messages.length]);

  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-8 w-8",
    lg: "h-12 w-12",
  };

  const textSizeClasses = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
  };

  const icons = [Sparkles, BookOpen, PenTool, Target];
  const CurrentIcon = icons[currentMessageIndex % icons.length];

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      {showIcon && (
        <div className="relative">
          <div className="absolute inset-0 animate-ping">
            <div className="p-4 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full opacity-20" />
          </div>
          <div className="relative p-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-full">
            <CurrentIcon className={`${sizeClasses[size]} text-white`} />
          </div>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Loader2
          className={`${sizeClasses[size]} animate-spin text-blue-600`}
        />
        <span
          className={`${textSizeClasses[size]
            } font-medium text-gray-700 transition-opacity duration-200 ${isVisible ? "opacity-100" : "opacity-0"
            }`}
        >
          {messages[currentMessageIndex]}
        </span>
      </div>
    </div>
  );
}

export function SubmissionLoadingAnimation({
  size = "md",
}: {
  size?: "sm" | "md" | "lg";
}) {
  return (
    <LoadingAnimation
      size={size}
      messages={submissionMessages}
      showIcon={true}
    />
  );
}
