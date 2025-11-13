"use client";

import type React from "react";
import { useState } from "react";
import { UniversityLogo } from "@/components/ui/university-logo";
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
  Target,
  Info,
} from "lucide-react";
import type { RecommendedUniversityResponse } from "@/types/recommendation";
import toast from "react-hot-toast";

interface RecomUniversityCardProps {
  university: RecommendedUniversityResponse & { isCompared?: boolean };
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
  const router = useRouter();

  const [isExpanded, setIsExpanded] = useState(false);
  const [isAthleticsExpanded, setIsAthleticsExpanded] = useState(false);
  const [isExtracurricularsExpanded, setIsExtracurricularsExpanded] =
    useState(false);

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

  // Format percentage
  const formatPercentage = (value: number) => {
    // Value is now already a percentage (0-100), not decimal (0-1)
    const clampedValue = Math.min(Math.max(value, 0), 100);

    return `${clampedValue.toFixed(1)}%`;
  };

  // Get acceptance rate from university data
  const acceptanceRate =
    safeGet(() => university.university.academics.admission_rate, 0) || 0;

  // Get acceptance rate styling
  const getAcceptanceRateStyle = (rate: number) => {
    // Convert to percentage if needed (assuming rate is between 0-1)
    const percentage = rate < 1 ? rate * 100 : rate;

    if (percentage >= 80) {
      return {
        badgeClass:
          "bg-[hsl(var(--success))] hover:brightness-110 text-[hsl(var(--success-foreground))]",
        borderClass: "border-t-[hsl(var(--success))]",
      };
    } else if (percentage >= 50) {
      return {
        badgeClass: "bg-primary hover:brightness-110 text-primary-foreground",
        borderClass: "border-t-primary",
      };
    } else {
      return {
        badgeClass: "bg-amber-600 hover:brightness-110 text-amber-50",
        borderClass: "border-t-amber-500",
      };
    }
  };

  const acceptanceStyle = getAcceptanceRateStyle(acceptanceRate);

  // Handle card click
  const handleCardClick = () => {
    router.push(`/universities/${university.university_id}`);
  };

  // Generate unique ID for comparison (use university_id as primary for uniqueness)
  const uniqueId =
    university.university_id || university.recommendation_id || "";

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

    onToggleCompare(uniqueId);
  };

  // V2 Lite: Get classification
  const classification = university.classification || "";
  
  // V2 Lite: Get classification badge styling
  const getClassificationBadgeClass = (classification: string) => {
    switch (classification) {
      case "SAFE":
        return "bg-green-500 hover:bg-green-600 text-white";
      case "TARGET":
        return "bg-blue-500 hover:bg-blue-600 text-white";
      case "REACH":
        return "bg-amber-500 hover:bg-amber-600 text-white";
      default:
        return "bg-gray-500 hover:bg-gray-600 text-white";
    }
  };

  // Check if enrichment data is available (V2 Lite + Legacy)
  const hasPersonalizedReasons = safeGetArray(() => university.extra_data.personalized_reasons).length > 0;
  const hasImprovementSuggestions = safeGet(() => university.extra_data.improvement_suggestions, "").length > 0;
  const hasCompetitiveContext = safeGet(() => university.extra_data.competitive_context, "").length > 0;
  const hasFitHighlights = safeGetArray(() => university.extra_data.fit_highlights).length > 0;
  
  // Legacy fields (for backward compatibility)
  const hasReason = safeGetArray(() => university.extra_data.reason).length > 0;
  const hasSuggestions = safeGetArray(() => university.extra_data.suggest).length > 0;
  
  const hasAthletics = safeGetArray(() => university.extra_data.athletics).length > 0;
  const hasExtracurriculars = safeGetArray(() => university.extra_data.extracurriculars).length > 0;

  // Determine if we should show enrichment loading indicators
  const showEnrichmentIndicators =
    isEnrichmentPending && (!hasPersonalizedReasons && !hasReason);

  return (
    <Card
      className={`overflow-hidden hover:shadow-md transition-shadow duration-200 border-t-[5px] ${acceptanceStyle.borderClass}`}
    >
      <CardContent className="p-0">
        <div className="p-5 pt-6">
          {/* University header */}
          <div className="flex items-start gap-4 mb-5">
            <div className="h-14 w-14 rounded-lg shrink-0 relative overflow-hidden bg-muted/30 border shadow-xs">
              <UniversityLogo
                src={`/api/university-logo/${university.university_id}`}
                alt={university.university.name}
                fill
                className="p-1"
                fallbackClassName="w-full h-full rounded-lg"
              />
            </div>
            <div className="flex-1 pt-1">
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-xl line-clamp-1">
                  {safeGet(() => university.university.name, "College")}
                </h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center text-sm text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 mr-1" />
                  <span>
                    {safeGet(() => university.university.state, "USA")}
                  </span>
                </div>
                {/* V2 Lite: Classification Badge */}
                {classification && (
                  <Badge className={`text-xs ${getClassificationBadgeClass(classification)}`}>
                    {classification}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Key Statistics */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            {/* Admission Rate */}
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2 mb-1">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                <span className="text-xs font-medium text-gray-700">
                  Acceptance Rate
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span
                  className={`text-lg font-bold ${acceptanceRate >= 0.5 ? "text-green-600" : acceptanceRate >= 0.3 ? "text-amber-600" : "text-red-600"}`}
                >
                  {acceptanceRate > 0
                    ? formatPercentage(acceptanceRate)
                    : "Open"}
                </span>
              </div>
            </div>

            {/* Graduation Rate */}
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2 mb-1">
                <GraduationCap className="h-4 w-4 text-purple-600" />
                <span className="text-xs font-medium text-gray-700">
                  Graduation Rate
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold text-gray-900">
                  {safeGet(() => university.university.academics.graduation_rate, 0) > 0
                    ? formatPercentage(
                        safeGet(() => university.university.academics.graduation_rate, 0)
                      )
                    : "N/A"}
                </span>
              </div>
            </div>

            {/* GPA Requirement */}
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2 mb-1">
                <Award className="h-4 w-4 text-purple-600" />
                <span className="text-xs font-medium text-gray-700">
                  GPA Req
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold text-gray-900">
                  {safeGet(
                    () => university.university.academics.cgpa_min,
                    0
                  ) || "Open"}
                </span>
                <div className="flex items-center gap-1">
                  {university.extra_data.gpa_requirement_met ? (
                    <CheckCircle className="h-3 w-3 text-green-600" />
                  ) : (
                    <XCircle className="h-3 w-3 text-red-500" />
                  )}
                </div>
              </div>
            </div>

            {/* School Size */}
            <div className="bg-white rounded-lg border p-3">
              <div className="flex items-center gap-2 mb-1">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                <span className="text-xs font-medium text-gray-700">
                  Students
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-bold text-gray-900">
                  {safeGet(() => university.extra_data.school_size, 0)
                    ? `${Math.round(university.extra_data.school_size / 1000)}k`
                    : "N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Match Indicators */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-gray-700 flex items-center gap-1">
              <Target className="h-4 w-4" />
              Profile Match
            </h4>

            <div className="grid grid-cols-2 gap-2">
              {/* Location Match */}
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs ${
                  university.extra_data.location_match
                    ? "bg-green-50 border border-green-200"
                    : "bg-gray-50 border border-gray-200"
                }`}
              >
                {university.extra_data.location_match ? (
                  <CheckCircle className="h-3 w-3 text-green-600" />
                ) : (
                  <XCircle className="h-3 w-3 text-gray-400" />
                )}
                <span
                  className={
                    university.extra_data.location_match
                      ? "text-green-700"
                      : "text-gray-600"
                  }
                >
                  Location
                </span>
              </div>

              {/* Major Match */}
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs ${
                  university.extra_data.major_match
                    ? "bg-green-50 border border-green-200"
                    : "bg-gray-50 border border-gray-200"
                }`}
              >
                {university.extra_data.major_match ? (
                  <CheckCircle className="h-3 w-3 text-green-600" />
                ) : (
                  <XCircle className="h-3 w-3 text-gray-400" />
                )}
                <span
                  className={
                    university.extra_data.major_match
                      ? "text-green-700"
                      : "text-gray-600"
                  }
                >
                  Major
                </span>
              </div>

              {/* Athletics Match */}
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs ${
                  university.extra_data.athletics_match
                    ? "bg-green-50 border border-green-200"
                    : "bg-gray-50 border border-gray-200"
                }`}
              >
                {university.extra_data.athletics_match ? (
                  <CheckCircle className="h-3 w-3 text-green-600" />
                ) : (
                  <XCircle className="h-3 w-3 text-gray-400" />
                )}
                <span
                  className={
                    university.extra_data.athletics_match
                      ? "text-green-700"
                      : "text-gray-600"
                  }
                >
                  Athletics
                </span>
              </div>

              {/* Campus Setting Match */}
              <div
                className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs ${
                  university.extra_data.campus_setting_match
                    ? "bg-green-50 border border-green-200"
                    : "bg-gray-50 border border-gray-200"
                }`}
              >
                {university.extra_data.campus_setting_match ? (
                  <CheckCircle className="h-3 w-3 text-green-600" />
                ) : (
                  <XCircle className="h-3 w-3 text-gray-400" />
                )}
                <span
                  className={
                    university.extra_data.campus_setting_match
                      ? "text-green-700"
                      : "text-gray-600"
                  }
                >
                  Campus
                </span>
              </div>
            </div>

            {/* Additional Academic Requirements */}
            <div className="pt-2 border-t border-gray-100">
              <div className="flex flex-wrap gap-2">
                {/* SAT Requirement */}
                <div
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${
                    university.extra_data.sat_requirement_met
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {university.extra_data.sat_requirement_met ? (
                    <CheckCircle className="h-3 w-3" />
                  ) : (
                    <XCircle className="h-3 w-3" />
                  )}
                  <span>SAT</span>
                </div>

                {/* ACT Requirement */}
                <div
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${
                    university.extra_data.act_requirement_met
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {university.extra_data.act_requirement_met ? (
                    <CheckCircle className="h-3 w-3" />
                  ) : (
                    <XCircle className="h-3 w-3" />
                  )}
                  <span>ACT</span>
                </div>

                {/* Campus Setting Badge */}
                <div className="flex items-center gap-1 px-2 py-1 rounded text-xs bg-blue-100 text-blue-700">
                  <MapPin className="h-3 w-3" />
                  <span>
                    {safeGet(() => university.extra_data.campus_setting, "N/A")}
                  </span>
                </div>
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
              {/* V2 Lite: Personalized Reasons (with legacy fallback) */}
              {hasPersonalizedReasons || hasReason ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-[hsl(var(--success))]" />
                    Why This College Matches Your Profile
                  </h4>
                  <ul className="list-disc pl-5 space-y-2">
                    {(hasPersonalizedReasons 
                      ? safeGetArray(() => university.extra_data.personalized_reasons)
                      : safeGetArray(() => university.extra_data.reason)
                    ).map((reason, index) => (
                      <li
                        key={index}
                        className="text-sm text-muted-foreground"
                      >
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : showEnrichmentIndicators ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-[hsl(var(--success))]" />
                    Why This College Matches Your Profile
                    <div className="flex items-center gap-1 ml-2">
                      <div className="animate-spin rounded-full h-3 w-3 border border-primary border-t-transparent"></div>
                      <span className="text-xs text-primary">
                        Generating...
                      </span>
                    </div>
                  </h4>
                  <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                    <p className="text-sm text-primary">
                      ⚡ We're analyzing this college's fit with your profile
                      and will show personalized match reasons shortly.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* V2 Lite: Competitive Context */}
              {hasCompetitiveContext && (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Info className="h-4 w-4 text-blue-600" />
                    Competitive Context
                  </h4>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-sm text-gray-700">
                      {university.extra_data.competitive_context}
                    </p>
                  </div>
                </div>
              )}

              {/* V2 Lite: Improvement Suggestions (with legacy fallback) */}
              {hasImprovementSuggestions || hasSuggestions ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Lightbulb className="h-4 w-4 text-amber-600" />
                    How to Strengthen Your Application
                  </h4>
                  {hasImprovementSuggestions ? (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                      <p className="text-sm text-gray-700 whitespace-pre-line">
                        {university.extra_data.improvement_suggestions}
                      </p>
                    </div>
                  ) : (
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
                  )}
                </div>
              ) : showEnrichmentIndicators ? (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Lightbulb className="h-4 w-4 text-amber-600" />
                    How to Strengthen Your Application
                    <div className="flex items-center gap-1 ml-2">
                      <div className="animate-spin rounded-full h-3 w-3 border border-primary border-t-transparent"></div>
                      <span className="text-xs text-primary">
                        Generating...
                      </span>
                    </div>
                  </h4>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <p className="text-sm text-amber-700">
                      💡 We're crafting personalized recommendations and action
                      items to help you maximize your chances at this college.
                    </p>
                  </div>
                </div>
              ) : null}

              {/* V2 Lite: Fit Highlights */}
              {hasFitHighlights && (
                <div className="mb-5">
                  <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                    <Target className="h-4 w-4 text-purple-600" />
                    Fit Highlights
                  </h4>
                  <ul className="list-disc pl-5 space-y-2">
                    {safeGetArray(() => university.extra_data.fit_highlights).map(
                      (highlight, index) => (
                        <li
                          key={index}
                          className="text-sm text-muted-foreground"
                        >
                          {highlight}
                        </li>
                      )
                    )}
                  </ul>
                </div>
              )}

              {/* Athletics */}
              {hasAthletics && (
                <Collapsible
                  open={isAthleticsExpanded}
                  onOpenChange={setIsAthleticsExpanded}
                  className="my-4"
                >
                  <CollapsibleTrigger asChild>
                    <button className="flex items-center justify-between w-full mb-2 hover:bg-muted/30 rounded-md p-2 -ml-2">
                      <h4 className="font-medium text-sm flex items-center gap-1.5">
                        <Bookmark className="h-4 w-4 text-blue-600" />
                        Athletic Programs
                        <span className="text-xs text-muted-foreground font-normal">
                          ({safeGetArray(() => university.extra_data.athletics).length})
                        </span>
                      </h4>
                      {isAthleticsExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="flex flex-wrap gap-2">
                      {safeGetArray(() => university.extra_data.athletics).map(
                        (athletic, index) => (
                          <Badge
                            key={index}
                            variant="outline"
                            className="text-xs font-normal"
                          >
                            {athletic}
                          </Badge>
                        )
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Extracurriculars */}
              {hasExtracurriculars && (
                <Collapsible
                  open={isExtracurricularsExpanded}
                  onOpenChange={setIsExtracurricularsExpanded}
                  className="my-4"
                >
                  <CollapsibleTrigger asChild>
                    <button className="flex items-center justify-between w-full mb-2 hover:bg-muted/30 rounded-md p-2 -ml-2">
                      <h4 className="font-medium text-sm flex items-center gap-1.5">
                        <BookOpen className="h-4 w-4 text-purple-600" />
                        Extracurricular Activities
                        <span className="text-xs text-muted-foreground font-normal">
                          ({safeGetArray(() => university.extra_data.extracurriculars).length})
                        </span>
                      </h4>
                      {isExtracurricularsExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="flex flex-wrap gap-2">
                      {safeGetArray(
                        () => university.extra_data.extracurriculars
                      ).map((activity, index) => (
                        <Badge
                          key={index}
                          variant="outline"
                          className="text-xs font-normal"
                        >
                          {activity}
                        </Badge>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Show message when no enrichment data and not pending */}
              {!hasPersonalizedReasons && !hasReason && !hasImprovementSuggestions && !hasSuggestions && !showEnrichmentIndicators && (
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
            id={`compare-${uniqueId}`}
            checked={university.isCompared}
            disabled={!university.isCompared && compareCount >= 3}
            onCheckedChange={() => onToggleCompare(uniqueId)}
            onClick={(e) => e.stopPropagation()}
          />
          <label
            htmlFor={`compare-${uniqueId}`}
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
