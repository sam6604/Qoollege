"use client";

import type React from "react";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  GraduationCap,
  MapPin,
  DollarSign,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  CheckCircle,
  XCircle,
  BookOpen,
  BarChart3,
  Award,
  Lightbulb,
  Bookmark,
  Shield,
  Target,
  TrendingUp,
  Mountain,
  ShieldCheck,
} from "lucide-react";
import type { UniversityRecommendation } from "@/types/recommendation";
import toast from "react-hot-toast";

interface RecomUniversityCardProps {
  university: UniversityRecommendation;
  onToggleCompare: (id: string) => void;
  compareCount: number;
  isEnrichmentPending?: boolean; // Add prop to indicate if enrichment is still being processed
}

export function RecomUniversityCard({
  university,
  onToggleCompare,
  compareCount,
  isEnrichmentPending = false,
}: RecomUniversityCardProps) {
  // console.log("university", university);
  const router = useRouter();

  const [logoError, setLogoError] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Safe access helper function with improved error handling
  const safeGet = <T,>(accessor: () => T, fallback: T): T => {
    try {
      const value = accessor();

      return value !== undefined &&
        value !== null &&
        value !== "" &&
        value !== 0 &&
        value !== "undefined"
        ? value
        : fallback;
    } catch (e) {
      return fallback;
    }
  };

  // Safe array access helper function
  const safeGetArray = (accessor: () => any): any[] => {
    try {
      const value = accessor();
      return Array.isArray(value) && value.length > 0 ? value : [];
    } catch (e) {
      return [];
    }
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Format percentage
  const formatPercentage = (value: number) => {
    const adjustedValue = value < 1 ? value : value / 100;

    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(adjustedValue);
  };

  // Get acceptance rate
  const acceptanceRate = safeGet(() => university.acceptance_rate, 0);

  // Get acceptance rate styling
  const getAcceptanceRateStyle = (rate: number) => {
    // Convert to percentage if needed (assuming rate is between 0-1)
    const percentage = rate < 1 ? rate * 100 : rate;

    if (percentage >= 80) {
      return {
        badgeClass: "bg-green-600 hover:bg-green-700 text-white",
        borderClass: "border-t-green-500",
      };
    } else if (percentage >= 50) {
      return {
        badgeClass: "bg-blue-600 hover:bg-blue-700 text-white",
        borderClass: "border-t-blue-500",
      };
    } else {
      return {
        badgeClass: "bg-yellow-700 hover:bg-yellow-800 text-white",
        borderClass: "border-t-yellow-500",
      };
    }
  };

  const acceptanceStyle = getAcceptanceRateStyle(acceptanceRate);

  // Get classification styling
  const getClassificationStyle = (classification: string) => {
    switch (classification?.toLowerCase()) {
      case "safe":
        return {
          variant: "default" as const,
          className:
            "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800 hover:bg-green-200",
          icon: Shield,
        };
      case "target":
        return {
          variant: "default" as const,
          className:
            "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800 hover:bg-blue-200",
          icon: Target,
        };
      case "reach":
        return {
          variant: "default" as const,
          className:
            "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800 hover:bg-amber-200",
          icon: TrendingUp,
        };
      default:
        return {
          variant: "outline" as const,
          className: "",
          icon: Award,
        };
    }
  };

  const classificationStyle = getClassificationStyle(
    university.classification || ""
  );

  // Handle card click
  const handleCardClick = () => {
    router.push(`/universities/${university.university_id}`);
  };

  // Handle compare toggle with limit check
  const handleCompareToggle = (e: React.MouseEvent) => {
    e.stopPropagation();

    // If not already compared and already at limit, show toast
    if (!university.isCompared && compareCount >= 2) {
      toast.error(
        "You can only compare two colleges at a time. Please remove one to add another."
      );
      return;
    }

    onToggleCompare(university.id);
  };

  // Check if enrichment data is available
  const hasReason = safeGetArray(() => university.extra_data.reason).length > 0;
  const hasSuggestions =
    safeGetArray(() => university.extra_data.suggest).length > 0;
  const hasPrograms =
    safeGetArray(() => university.extra_data.programs).length > 0;

  // Determine if we should show enrichment loading indicators
  const showEnrichmentIndicators =
    isEnrichmentPending && (!hasReason || !hasSuggestions);

  return (
    <Card
      className={`overflow-hidden hover:shadow-md transition-shadow duration-200 border-t-[5px] ${acceptanceStyle.borderClass}`}
    >
      <CardContent className="p-0">
        <div className="p-5 pt-6">
          {/* University header */}
          <div className="flex items-start gap-4 mb-5">
            <div className="h-14 w-14 rounded-lg flex-shrink-0 relative overflow-hidden bg-muted/30 border shadow-sm">
              {!logoError ? (
                <Image
                  src={`/api/university-logo/${university.university_id}`}
                  alt={university.university.name}
                  fill
                  className="object-contain p-1"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <GraduationCap className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
            </div>
            <div className="flex-1 pt-1">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-xl line-clamp-1">
                  {safeGet(() => university.university.name, "College")}
                </h3>
                {/* <Badge
                  variant="default"
                  className={`text-sm px-3 py-1.5 font-bold flex-shrink-0 ${acceptanceStyle.badgeClass}`}
                >
                  {formatPercentage(acceptanceRate)} chances
                </Badge> */}
                {university.classification && (
                  <Badge
                    variant={classificationStyle.variant}
                    className={`flex items-center gap-1 text-sm px-3 py-1.5 font-bold flex-shrink-0 ${classificationStyle.className}`}
                  >
                    <classificationStyle.icon className="h-3 w-3" />
                    {university.classification}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {/* <div className="flex items-center text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 mr-1" />
                  <span>USA</span>
                </div> */}
              </div>
            </div>
          </div>

          {/* Match score */}
          {/* <div className="mb-5">
            <div className="flex justify-between text-sm mb-1.5">
              <span className="text-muted-foreground font-medium">
                Match Score
              </span>
              <span className="font-semibold">
                {safeGet(() => university.user_score, 0)} /{" "}
                {safeGet(() => Math.round(university.max_score), 0)}
              </span>
            </div>
            <Progress
              value={matchPercentage}
              className="h-2.5 rounded-full"
              indicatorClassName={cn("rounded-full", matchColor)}
            />
          </div> */}

          {/* Match indicators - removed since classification is now next to the name */}

          {/* Key stats */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-4 mb-5">
            <div className="flex items-center gap-2">
              <div className="bg-blue-50 dark:bg-blue-900/20 p-1.5 rounded-md">
                <BarChart3 className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Acceptance</p>
                <p className="font-medium">
                  {safeGet(
                    () => formatPercentage(university.acceptance_rate),
                    "Not available"
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="bg-green-50 dark:bg-green-900/20 p-1.5 rounded-md">
                <Award className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Graduation Rate</p>
                <p className="font-medium">
                  {safeGet(
                    () =>
                      university.university.academics.graduation_rate
                        ? formatPercentage(
                            university.university.academics.graduation_rate
                          )
                        : "Not available",
                    "Not available"
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="bg-purple-50 dark:bg-purple-900/20 p-1.5 rounded-md">
                <BookOpen className="h-4 w-4 text-purple-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">SAT Range</p>

                <p className="font-medium">
                  {university.university.admissions.SAT.min &&
                  university.university.admissions.SAT.max ? (
                    <span>
                      {university.university.admissions.SAT.min}-
                      {university.university.admissions.SAT.max}
                    </span>
                  ) : (
                    "Not available"
                  )}
                  {/* {safeGet(
                    () =>
                      `${university.university.admissions.SAT.min}-${university.university.admissions.SAT.max}`,
                    "Not available"
                  )} */}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="bg-amber-50 dark:bg-amber-900/20 p-1.5 rounded-md">
                <DollarSign className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">In-State</p>
                <p className="font-medium">
                  {safeGet(
                    () =>
                      formatCurrency(
                        university.university.academics.tuition.in_state
                      ),
                    "Not available"
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible section */}
        <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              className="w-full flex items-center justify-center py-2 h-9 rounded-none border-t hover:bg-muted/30"
            >
              {isExpanded ? "Show Less" : "Show More"}
              {isExpanded ? (
                <ChevronUp className="ml-2 h-4 w-4" />
              ) : (
                <ChevronDown className="ml-2 h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="p-5 pt-3 border-t bg-muted/5">
              {/* Why this university */}
              {hasReason ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-green-600" />
                    Why This College Matches Your Profile
                  </h4>
                  <ul className="list-disc pl-5 space-y-2">
                    {safeGetArray(() => university.extra_data.reason).map(
                      (reason, index) => (
                        <li
                          key={index}
                          className="text-sm text-muted-foreground"
                        >
                          {reason}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              ) : showEnrichmentIndicators ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-green-600" />
                    Why This College Matches Your Profile
                    <div className="flex items-center gap-1 ml-2">
                      <div className="animate-spin rounded-full h-3 w-3 border border-blue-600 border-t-transparent"></div>
                      <span className="text-xs text-blue-600">
                        Generating...
                      </span>
                    </div>
                  </h4>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm text-blue-700">
                      ⚡ We're analyzing this college's fit with your profile
                      and will show personalized match reasons shortly. This
                      helps you understand why this college is recommended for
                      you.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Programs */}
              {/* {hasPrograms && (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Bookmark className="h-4 w-4 text-blue-600" />
                    Available Programs
                  </h4>
                  <ul className="list-disc pl-5 space-y-2">
                    {safeGetArray(() => university.extra_data.programs).map(
                      (program, index) => (
                        <li
                          key={index}
                          className="text-sm text-muted-foreground"
                        >
                          {program}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )} */}

              {/* Suggestions */}
              {hasSuggestions ? (
                <div>
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Lightbulb className="h-4 w-4 text-amber-600" />
                    Recommendations for You
                  </h4>
                  <ul className="list-disc pl-5 space-y-2">
                    {safeGetArray(() => university.extra_data.suggest).map(
                      (suggestion, index) => (
                        <li
                          key={index}
                          className="text-sm text-muted-foreground"
                        >
                          {suggestion}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              ) : showEnrichmentIndicators ? (
                <div>
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Lightbulb className="h-4 w-4 text-amber-600" />
                    Recommendations for You
                    <div className="flex items-center gap-1 ml-2">
                      <div className="animate-spin rounded-full h-3 w-3 border border-blue-600 border-t-transparent"></div>
                      <span className="text-xs text-blue-600">
                        Generating...
                      </span>
                    </div>
                  </h4>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-sm text-amber-700">
                      💡 We're crafting personalized recommendations and action
                      items to help you maximize your chances at this college.
                      These insights will appear soon!
                    </p>
                  </div>
                </div>
              ) : null}

              {/* Show message when no enrichment data and not pending */}
              {!hasReason && !hasSuggestions && !showEnrichmentIndicators && (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">
                    Additional insights not available for this college.
                  </p>
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>

      <CardFooter className="flex justify-between p-4 pt-3 border-t bg-muted/5">
        <div className="flex items-center gap-2">
          <Checkbox
            id={`compare-${university.id}`}
            checked={university.isCompared}
            disabled={!university.isCompared && compareCount >= 3}
            onCheckedChange={() => onToggleCompare(university.id)}
            onClick={(e) => e.stopPropagation()}
          />
          <label
            htmlFor={`compare-${university.id}`}
            className={`text-sm font-medium leading-none ${
              !university.isCompared && compareCount >= 3
                ? "cursor-not-allowed opacity-70"
                : "cursor-pointer"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            Add to Compare
          </label>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={handleCardClick}
        >
          View Details
          <ExternalLink className="h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
}
