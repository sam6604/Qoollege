"use client";

import { Button } from "@/components/ui/button";
import { UniversityComparisonModal } from "./university-comparison-modal";
import { useUniversityComparison } from "@/hooks/use-university-comparison";
import { BarChart3 } from "lucide-react";

interface ComparisonButtonProps {
  universityIds: string[];
  variant?:
    | "default"
    | "outline"
    | "secondary"
    | "ghost"
    | "link"
    | "destructive";
  size?: "default" | "sm" | "lg" | "icon";
  className?: string;
  disabled?: boolean;
}

export function ComparisonButton({
  universityIds,
  variant = "default",
  size = "default",
  className,
  disabled = false,
}: ComparisonButtonProps) {
  const { isComparisonOpen, openComparison, closeComparison } =
    useUniversityComparison();

  const handleCompare = () => {
    if (universityIds.length === 1) {
      console.error("Exactly 2 college IDs are required for comparison");
      return;
    }

    openComparison(universityIds);
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        onClick={handleCompare}
        disabled={
          universityIds.length > 3 || universityIds.length === 1 || disabled
        }
      >
        <BarChart3 className="mr-2 h-4 w-4" />
        Compare Colleges
      </Button>

      <UniversityComparisonModal
        universityIds={universityIds}
        isOpen={isComparisonOpen}
        onClose={closeComparison}
      />
    </>
  );
}
