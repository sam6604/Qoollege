"use client";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HelpCircle } from "lucide-react";

interface HelpButtonProps {
  onClick: () => void;
  variant?: "header" | "summary";
  className?: string;
}

export function HelpButton({ onClick, variant = "summary", className = "" }: HelpButtonProps) {
  if (variant === "header") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            onClick={onClick}
            className={`gap-2 ${className}`}
          >
            <HelpCircle className="h-4 w-4" />
            Help
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Get help with this section</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClick}
          className={`h-6 w-6 p-0 hover:bg-slate-100 ${className}`}
        >
          <HelpCircle className="h-3 w-3 text-slate-500" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>Get help with this section</p>
      </TooltipContent>
    </Tooltip>
  );
}