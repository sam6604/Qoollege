"use client";

import type React from "react";
import { useState } from "react";
import { UniversityLogo } from "@/components/ui/university-logo";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ExpandableInsightsModal } from "@/components/ui/expandable-insights-modal";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MapPin,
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
  Sparkles,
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

  const [isInsightsOpen, setIsInsightsOpen] = useState(false);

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
    // Use slug if available (from university object or extra_data), fallback to university_id
    const slug =
      (university.university as any)?.slug ||
      (university.extra_data as any)?.slug;
    router.push(`/universities/${slug || university.university_id}`);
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

  // V2 Lite: Get classification styling using shadcn tokens
  const getClassificationStyles = (classification: string) => {
    switch (classification) {
      case "SAFE":
        return {
          badge: "bg-emerald-600 dark:bg-emerald-500 text-white shadow-sm",
          border: "border-l-emerald-600 dark:border-l-emerald-500",
          bg: "bg-gradient-to-br from-emerald-50/40 dark:from-emerald-950/20 to-transparent",
          glow: "hover:shadow-lg",
        };
      case "TARGET":
        return {
          badge: "bg-blue-600 dark:bg-blue-500 text-white shadow-sm",
          border: "border-l-blue-600 dark:border-l-blue-500",
          bg: "bg-gradient-to-br from-blue-50/40 dark:from-blue-950/20 to-transparent",
          glow: "hover:shadow-lg",
        };
      case "REACH":
        return {
          badge: "bg-amber-600 dark:bg-amber-500 text-white shadow-sm",
          border: "border-l-amber-600 dark:border-l-amber-500",
          bg: "bg-gradient-to-br from-amber-50/40 dark:from-amber-950/20 to-transparent",
          glow: "hover:shadow-lg",
        };
      default:
        return {
          badge: "bg-secondary text-secondary-foreground shadow-sm",
          border: "border-l-border",
          bg: "bg-gradient-to-br from-muted/20 to-transparent",
          glow: "hover:shadow-lg",
        };
    }
  };

  const classificationStyles = getClassificationStyles(classification);

  // Check if enrichment data is available (V2 Lite + Legacy)
  const hasPersonalizedReasons =
    safeGetArray(() => university.extra_data.personalized_reasons).length > 0;
  const hasImprovementSuggestions =
    safeGet(() => university.extra_data.improvement_suggestions, "").length > 0;
  const hasCompetitiveContext =
    safeGet(() => university.extra_data.competitive_context, "").length > 0;
  const hasFitHighlights =
    safeGetArray(() => university.extra_data.fit_highlights).length > 0;

  // Legacy fields (for backward compatibility)
  const hasReason = safeGetArray(() => university.extra_data.reason).length > 0;
  const hasSuggestions =
    safeGetArray(() => university.extra_data.suggest).length > 0;

  const hasAthletics =
    safeGetArray(() => university.extra_data.athletics).length > 0;
  const hasExtracurriculars =
    safeGetArray(() => university.extra_data.extracurriculars).length > 0;

  // Determine if we should show enrichment loading indicators
  const showEnrichmentIndicators =
    isEnrichmentPending && !hasPersonalizedReasons && !hasReason;

  return (
    <Card
      className={`overflow-hidden hover:shadow-lg transition-all duration-300 border-l-4 ${classificationStyles.border} ${classificationStyles.glow} ${classificationStyles.bg}`}
    >
      <CardContent className="p-0">
        <div className="p-4">
          {/* University header - More compact */}
          <div className="flex items-start gap-3 mb-3">
            <div className="h-12 w-12 rounded-lg shrink-0 relative overflow-hidden bg-white border-2 shadow-sm">
              <UniversityLogo
                src={`/api/university-logo/${university.university_id}`}
                alt={university.university.name}
                fill
                className="p-0.5"
                fallbackClassName="w-full h-full rounded-lg"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="font-bold text-lg line-clamp-2 leading-tight">
                  {safeGet(() => university.university.name, "College")}
                </h3>
                {/* V2 Lite: Classification Badge - More prominent */}
                {classification && (
                  <Badge
                    className={`text-xs font-semibold px-2 py-0.5 shrink-0 ${classificationStyles.badge}`}
                  >
                    {classification}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" />
                <span>{safeGet(() => university.university.state, "USA")}</span>
                {university.extra_data.campus_setting && (
                  <>
                    <span className="text-muted-foreground/50">•</span>
                    <span className="capitalize">
                      {university.extra_data.campus_setting}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Key Statistics - Compact horizontal design */}
          <div className="grid grid-cols-3 gap-2 mb-3">
            {/* Admission Rate */}
            <div className="bg-card/80 backdrop-blur-sm rounded-lg border border-border p-2 hover:shadow-sm transition-shadow">
              <div className="flex items-center gap-1 mb-0.5">
                <BarChart3 className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Accept
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span
                  className={`text-base font-bold ${
                    acceptanceRate >= 0.5
                      ? "text-emerald-600 dark:text-emerald-400"
                      : acceptanceRate >= 0.3
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-red-600 dark:text-red-400"
                  }`}
                >
                  {acceptanceRate > 0
                    ? formatPercentage(acceptanceRate)
                    : "Open"}
                </span>
              </div>
            </div>

            {/* GPA Requirement */}
            <div className="bg-card/80 backdrop-blur-sm rounded-lg border border-border p-2 hover:shadow-sm transition-shadow">
              <div className="flex items-center gap-1 mb-0.5">
                <Award className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  GPA
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-base font-bold text-foreground">
                  {safeGet(() => university.university.academics.cgpa_min, 0) ||
                    "Open"}
                </span>
                {university.extra_data.gpa_requirement_met ? (
                  <CheckCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-red-500 dark:text-red-400" />
                )}
              </div>
            </div>

            {/* School Size */}
            <div className="bg-card/80 backdrop-blur-sm rounded-lg border border-border p-2 hover:shadow-sm transition-shadow">
              <div className="flex items-center gap-1 mb-0.5">
                <BookOpen className="h-3 w-3 text-pink-600 dark:text-pink-400" />
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">
                  Size
                </span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-base font-bold text-foreground">
                  {safeGet(() => university.extra_data.school_size, 0)
                    ? `${Math.round(university.extra_data.school_size / 1000)}k`
                    : "N/A"}
                </span>
              </div>
            </div>
          </div>

          {/* Match Indicators - Compact chip design */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-semibold text-foreground uppercase tracking-wide">
                Profile Matches
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {/* Major Match */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.major_match
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted border-border text-muted-foreground"
                }`}
              >
                {university.extra_data.major_match ? "✓" : "○"} Major
              </Badge>

              {/* Location Match */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.location_match
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted border-border text-muted-foreground"
                }`}
              >
                {university.extra_data.location_match ? "✓" : "○"} Location
              </Badge>

              {/* Athletics Match */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.athletics_match
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted border-border text-muted-foreground"
                }`}
              >
                {university.extra_data.athletics_match ? "✓" : "○"} Athletics
              </Badge>

              {/* Campus Match */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.campus_setting_match
                    ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted border-border text-muted-foreground"
                }`}
              >
                {university.extra_data.campus_setting_match ? "✓" : "○"} Campus
              </Badge>

              {/* Divider */}
              <div className="w-px h-5 bg-border self-center" />

              {/* SAT Requirement */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.sat_requirement_met
                    ? "bg-blue-50 dark:bg-blue-950/30 border-blue-600 dark:border-blue-500 text-blue-700 dark:text-blue-400"
                    : "bg-destructive/10 dark:bg-destructive/20 border-destructive/50 text-destructive dark:text-destructive"
                }`}
              >
                {university.extra_data.sat_requirement_met ? "✓" : "✗"} SAT
              </Badge>

              {/* ACT Requirement */}
              <Badge
                variant="outline"
                className={`text-[10px] font-medium px-2 py-0.5 ${
                  university.extra_data.act_requirement_met
                    ? "bg-blue-50 dark:bg-blue-950/30 border-blue-600 dark:border-blue-500 text-blue-700 dark:text-blue-400"
                    : "bg-destructive/10 dark:bg-destructive/20 border-destructive/50 text-destructive dark:text-destructive"
                }`}
              >
                {university.extra_data.act_requirement_met ? "✓" : "✗"} ACT
              </Badge>
            </div>
          </div>

          {/* Why We Recommend Button */}
          {(hasPersonalizedReasons ||
            hasReason ||
            hasImprovementSuggestions ||
            hasSuggestions ||
            hasCompetitiveContext ||
            hasFitHighlights ||
            showEnrichmentIndicators) && (
            <Button
              onClick={() => setIsInsightsOpen(true)}
              variant="outline"
              className="w-full mt-3 h-9 text-xs font-medium hover:bg-primary/5 transition-colors border-primary/20 hover:border-primary/40"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5 text-primary" />
              <span>Why We Recommend This</span>
            </Button>
          )}
        </div>

        {/* Expandable Insights Modal */}
        <ExpandableInsightsModal
          isOpen={isInsightsOpen}
          onClose={() => setIsInsightsOpen(false)}
        >
          <Tabs defaultValue="overview" className="w-full">
            <TabsList
              className="grid w-full mb-4"
              style={{
                gridTemplateColumns: `repeat(${1 + (hasAthletics ? 1 : 0) + (hasExtracurriculars ? 1 : 0)}, 1fr)`,
              }}
            >
              <TabsTrigger value="overview" className="text-xs">
                <Award className="h-3.5 w-3.5 mr-1.5" />
                Overview
              </TabsTrigger>
              {hasAthletics && (
                <TabsTrigger value="athletics" className="text-xs">
                  <Bookmark className="h-3.5 w-3.5 mr-1.5" />
                  Athletics
                  <Badge
                    variant="secondary"
                    className="text-[10px] h-4 px-1.5 ml-1.5"
                  >
                    {safeGetArray(() => university.extra_data.athletics).length}
                  </Badge>
                </TabsTrigger>
              )}
              {hasExtracurriculars && (
                <TabsTrigger value="extracurriculars" className="text-xs">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  Extracurriculars
                  <Badge
                    variant="secondary"
                    className="text-[10px] h-4 px-1.5 ml-1.5"
                  >
                    {
                      safeGetArray(() => university.extra_data.extracurriculars)
                        .length
                    }
                  </Badge>
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="overview" className="space-y-4 mt-0">
              {/* V2 Lite: Personalized Reasons (with legacy fallback) */}
              {hasPersonalizedReasons || hasReason ? (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Why This Matches You
                    </h4>
                  </div>
                  <div className="bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3">
                    <ul className="space-y-2">
                      {(hasPersonalizedReasons
                        ? safeGetArray(
                            () => university.extra_data.personalized_reasons
                          )
                        : safeGetArray(() => university.extra_data.reason)
                      ).map((reason, index) => (
                        <li
                          key={index}
                          className="text-sm text-foreground flex gap-2"
                        >
                          <span className="text-emerald-600 dark:text-emerald-400 shrink-0">
                            •
                          </span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : showEnrichmentIndicators ? (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Why This Matches You
                    </h4>
                    <div className="flex items-center gap-1 ml-auto">
                      <div className="animate-spin rounded-full h-3 w-3 border-2 border-primary border-t-transparent"></div>
                      <span className="text-xs text-primary font-medium">
                        Analyzing...
                      </span>
                    </div>
                  </div>
                  <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-sm text-blue-700 dark:text-blue-400">
                      ⚡ Analyzing your profile fit with this college...
                    </p>
                  </div>
                </div>
              ) : null}

              {/* V2 Lite: Competitive Context */}
              {hasCompetitiveContext && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Competitive Context
                    </h4>
                  </div>
                  <div className="bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-sm text-foreground leading-relaxed">
                      {university.extra_data.competitive_context}
                    </p>
                  </div>
                </div>
              )}

              {/* V2 Lite: Improvement Suggestions (with legacy fallback) */}
              {hasImprovementSuggestions || hasSuggestions ? (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Strengthen Your Application
                    </h4>
                  </div>
                  {hasImprovementSuggestions ? (
                    <div className="bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                      <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">
                        {university.extra_data.improvement_suggestions}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                      <ul className="space-y-2">
                        {safeGetArray(() => university.extra_data.suggest).map(
                          (suggestion, index) => (
                            <li
                              key={index}
                              className="text-sm text-foreground flex gap-2"
                            >
                              <span className="text-amber-600 dark:text-amber-400 shrink-0">
                                •
                              </span>
                              <span>{suggestion}</span>
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              ) : showEnrichmentIndicators ? (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Strengthen Your Application
                    </h4>
                    <div className="flex items-center gap-1 ml-auto">
                      <div className="animate-spin rounded-full h-3 w-3 border-2 border-primary border-t-transparent"></div>
                      <span className="text-xs text-primary font-medium">
                        Analyzing...
                      </span>
                    </div>
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                    <p className="text-sm text-amber-700 dark:text-amber-400">
                      💡 Crafting personalized improvement strategies...
                    </p>
                  </div>
                </div>
              ) : null}

              {/* V2 Lite: Fit Highlights */}
              {hasFitHighlights && (
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <Target className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Fit Highlights
                    </h4>
                  </div>
                  <div className="bg-purple-50/50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
                    <ul className="space-y-2">
                      {safeGetArray(
                        () => university.extra_data.fit_highlights
                      ).map((highlight, index) => (
                        <li
                          key={index}
                          className="text-sm text-foreground flex gap-2"
                        >
                          <span className="text-purple-600 dark:text-purple-400 shrink-0">
                            •
                          </span>
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Athletics Tab */}
            {hasAthletics && (
              <TabsContent value="athletics" className="mt-0">
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 mb-3">
                    <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Athletic Programs
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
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
                </div>
              </TabsContent>
            )}

            {/* Extracurriculars Tab */}
            {hasExtracurriculars && (
              <TabsContent value="extracurriculars" className="mt-0">
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 mb-3">
                    <BookOpen className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    <h4 className="font-semibold text-sm text-foreground">
                      Extracurriculars
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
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
                </div>
              </TabsContent>
            )}
          </Tabs>
        </ExpandableInsightsModal>
      </CardContent>

      <CardFooter className="flex justify-between items-center p-3 border-t border-border bg-gradient-to-r from-muted/5 to-transparent">
        <div className="flex items-center gap-2">
          <Checkbox
            id={`compare-${uniqueId}`}
            checked={university.isCompared}
            disabled={!university.isCompared && compareCount >= 3}
            onCheckedChange={() => onToggleCompare(uniqueId)}
            onClick={(e) => e.stopPropagation()}
            className="h-4 w-4"
          />
          <label
            htmlFor={`compare-${uniqueId}`}
            className={`text-xs font-medium leading-none text-foreground ${
              !university.isCompared && compareCount >= 3
                ? "cursor-not-allowed opacity-50"
                : "cursor-pointer hover:text-primary transition-colors"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            Compare
          </label>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 h-7 text-xs hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
          onClick={handleCardClick}
        >
          View Details
          <ExternalLink className="h-3 w-3" />
        </Button>
      </CardFooter>
    </Card>
  );
}
