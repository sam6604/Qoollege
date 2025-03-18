"use client";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  MapPin,
  DollarSign,
  Info,
  ExternalLink,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import toast from "react-hot-toast";
import type { UniversityRecommendation } from "@/types/recommendation";

interface RecomUniversityCardProps {
  university: UniversityRecommendation;
  onToggleCompare: (id: string) => void;
  compareCount?: number;
}

export function RecomUniversityCard({
  university,
  onToggleCompare,
  compareCount = 0,
}: RecomUniversityCardProps) {
  const router = useRouter();

  // Helper functions for formatting
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatPercentage = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(value);
  };

  // Get color based on classification/zone
  const getMatchColor = (zone: string) => {
    switch (zone) {
      case "green":
        return "bg-emerald-500 text-white";
      case "yellow":
        return "bg-amber-500 text-white";
      case "orange":
        return "bg-orange-500 text-white";
      case "red":
        return "bg-red-500 text-white";
      default:
        return "bg-primary text-white";
    }
  };

  // Get color for classification badge
  const getClassificationColor = (classification: string) => {
    switch (classification) {
      case "Safety":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "Target":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "Reach":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "Dream":
        return "bg-purple-100 text-purple-800 border-purple-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const handleViewDetails = () => {
    router.push(`/universities/${university.university.uuid}`);
  };

  // Handle compare toggle with limit check
  const handleCompareToggle = () => {
    // If not already compared and already at limit, show toast
    if (!university.isCompared && compareCount >= 2) {
      toast.error(
        "You can only compare two universities at a time. Please remove one to add another."
      );
      return;
    }

    onToggleCompare(university.uuid);
  };

  return (
    <div className="block h-full">
      <div className="rounded-lg border bg-card p-6 relative flex flex-col h-[330px]">
        {/* Top section with university name, match score, and actions */}
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-3 max-w-[19rem]">
            <div className="h-12 w-12 rounded-lg flex items-center justify-center bg-muted/30 flex-shrink-0">
              {university.university.universityMedia?.logo ? (
                <img
                  src={
                    university.university.universityMedia.logo ||
                    "/placeholder.svg" ||
                    "/placeholder.svg"
                  }
                  alt={university.university.universityName}
                  className="h-full w-full object-contain p-1"
                />
              ) : (
                <GraduationCap className="h-6 w-6 text-primary" />
              )}
            </div>
            <div>
              <h3 className="font-medium line-clamp-1">
                {university.university.universityName}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs",
                    getClassificationColor(university.classification)
                  )}
                >
                  {university.classification}
                </Badge>
                <span className="text-xs text-muted-foreground line-clamp-1">
                  {university.university.location.address}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 flex-shrink-0">
            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap",
                getMatchColor(university.zone)
              )}
            >
              {Math.round(university.user_score)}% match
            </span>
          </div>
        </div>

        {/* Key stats section */}
        <div className="mb-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">Acceptance Rate</p>
            <p className="font-medium">
              {formatPercentage(
                university.university.admissions.acceptanceRate
              )}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Graduation Rate</p>
            <p className="font-medium">
              {formatPercentage(
                university.university.academicData.graduationRate
              )}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">SAT Range</p>
            <p className="font-medium">
              {university.university.admissions.satRange}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">ACT Range</p>
            <p className="font-medium">
              {university.university.admissions.actRange}
            </p>
          </div>
        </div>

        {/* Recommendation reasons */}
        {university.extra_data.reason &&
          university.extra_data.reason.length > 0 && (
            <div className="mb-4">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1 text-sm text-muted-foreground cursor-help">
                      <Info className="h-4 w-4" />
                      <span>Why we recommend this</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <ul className="list-disc pl-4 space-y-1">
                      {university.extra_data.reason.map((reason, index) => (
                        <li key={index} className="text-sm">
                          {reason}
                        </li>
                      ))}
                    </ul>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}

        {/* Match indicators */}
        <div className="flex flex-wrap gap-2 mb-4">
          {university.extra_data.budgetMatch && (
            <Badge
              variant="outline"
              className="bg-green-50 text-green-700 border-green-200"
            >
              <DollarSign className="h-3 w-3 mr-1" /> Budget Match
            </Badge>
          )}
          {university.extra_data.locationMatch && (
            <Badge
              variant="outline"
              className="bg-blue-50 text-blue-700 border-blue-200"
            >
              <MapPin className="h-3 w-3 mr-1" /> Location Match
            </Badge>
          )}
          {university.university.academicData.typeOfSchool && (
            <Badge variant="outline">
              {university.university.academicData.typeOfSchool}
            </Badge>
          )}
        </div>

        {/* Flexible spacer */}
        <div className="flex-grow"></div>

        {/* Bottom actions: Compare checkbox and View Details button */}
        <div className="flex items-center justify-between mt-auto">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`compare-${university.uuid}`}
              checked={university.isCompared}
              className="cursor-pointer"
              disabled={!university.isCompared && compareCount >= 2}
              onCheckedChange={handleCompareToggle}
            />
            <label
              htmlFor={`compare-${university.uuid}`}
              className={`text-sm font-medium leading-none ${
                !university.isCompared && compareCount >= 2
                  ? "cursor-not-allowed opacity-70"
                  : "cursor-pointer"
              }`}
              onClick={() => {
                console.log("test");
                handleCompareToggle();
              }}
            >
              Add to Compare
            </label>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-1"
            onClick={handleViewDetails}
          >
            View Details
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
