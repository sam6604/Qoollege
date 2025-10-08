"use client";

import type React from "react";
import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  MapPin,
  X,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  BarChart3,
  DollarSign,
  School,
  BookOpen,
  Trophy,
  ExternalLink,
  Award,
  Lightbulb,
  CheckCircle,
} from "lucide-react";
import type { RecommendedUniversityResponse } from "@/types/recommendation";
import Image from "next/image";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ensureUrlProtocol } from "@/lib/utils";
import {
  formatPercentage,
  formatCurrency,
  formatScoreRange,
  formatCGPARange,
} from "@/lib/university-formatting";

interface RecommendationComparisonModalProps {
  recommendations: RecommendedUniversityResponse[];
  isOpen: boolean;
  onClose: () => void;
}

export function RecommendationComparisonModal({
  recommendations,
  isOpen,
  onClose,
}: RecommendationComparisonModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const containerRef = useRef<HTMLDivElement>(null);

  // Handle horizontal scrolling on mobile
  const scrollToIndex = (index: number) => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.offsetWidth;
      containerRef.current.scrollTo({
        left: index * containerWidth,
        behavior: "smooth",
      });
      setCurrentIndex(index);
    }
  };

  const handleScroll = () => {
    if (containerRef.current) {
      const containerWidth = containerRef.current.offsetWidth;
      const scrollPosition = containerRef.current.scrollLeft;
      const newIndex = Math.round(scrollPosition / containerWidth);
      setCurrentIndex(newIndex);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, []);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[95vw] w-[1200px] h-[90vh] p-0 overflow-hidden flex flex-col">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b sticky top-0 bg-background z-10 flex items-center justify-between">
            <DialogTitle className="text-xl font-bold">
              University Comparison
            </DialogTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </Button>
          </div>

          {/* Content */}
          <ScrollArea className="flex-1 overflow-auto">
            <div className="p-4">
              {/* Desktop View - Grid Layout */}
              <div
                className="hidden md:grid gap-4"
                style={{
                  gridTemplateColumns: `repeat(${recommendations.length}, 1fr)`,
                }}
              >
                {recommendations.map((recommendation) => (
                  <RecommendationComparisonCard
                    key={recommendation.university_id}
                    recommendation={recommendation}
                    isMobile={false}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                  />
                ))}
              </div>

              {/* Mobile View - Full Width Side Scroll */}
              <div className="md:hidden">
                {/* Navigation Controls */}
                <div className="flex justify-between mb-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => scrollToIndex(Math.max(0, currentIndex - 1))}
                    className="flex items-center gap-1"
                    disabled={currentIndex === 0}
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </Button>
                  <div className="text-sm text-muted-foreground">
                    {currentIndex + 1} of {recommendations.length}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      scrollToIndex(
                        Math.min(recommendations.length - 1, currentIndex + 1)
                      )
                    }
                    className="flex items-center gap-1"
                    disabled={currentIndex === recommendations.length - 1}
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {/* Scrollable Container */}
                <div
                  ref={containerRef}
                  className="flex overflow-x-auto snap-x snap-mandatory scrollbar-hide"
                >
                  {recommendations.map((recommendation, index) => (
                    <RecommendationComparisonCard
                      key={recommendation.university_id}
                      recommendation={recommendation}
                      isMobile={true}
                      index={index}
                      total={recommendations.length}
                      activeTab={activeTab}
                      onTabChange={setActiveTab}
                    />
                  ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface RecommendationComparisonCardProps {
  recommendation: RecommendedUniversityResponse;
  isMobile: boolean;
  index?: number;
  total?: number;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
}

function RecommendationComparisonCard({
  recommendation,
  isMobile,
  index,
  total,
  activeTab = "overview",
  onTabChange,
}: RecommendationComparisonCardProps) {
  const [logoError, setLogoError] = useState(false);

  // Safe access helper function with improved error handling
  const safeGet = <T,>(accessor: () => T, fallback: T): T => {
    try {
      const value = accessor();
      return value !== undefined && value !== null ? value : fallback;
    } catch (e) {
      return fallback;
    }
  };

  // Calculate match percentage based on university score (to match the progress bar value)
  const matchPercentage = Math.min(
    Math.round(recommendation.extra_data.university_score || 0),
    100
  );

  const university = recommendation.university;

  const commonAppUrl = ensureUrlProtocol(
    university.academics.application_methods.common_app_url
  );

  // Determine match color based on university score percentage
  const matchColor =
    matchPercentage >= 90
      ? "bg-[hsl(var(--success))]"
      : matchPercentage >= 75
        ? "bg-primary"
        : "bg-amber-500";

  const hasValidSAT = (() => {
    const SAT = safeGet(() => university.admissions.SAT, null);
    if (!SAT) return false;

    return (
      (SAT.perc25 !== null && SAT.perc25 !== 0 && SAT.perc25 !== undefined) ||
      (SAT.perc50 !== null && SAT.perc50 !== 0 && SAT.perc50 !== undefined) ||
      (SAT.perc75 !== null && SAT.perc75 !== 0 && SAT.perc75 !== undefined) ||
      (SAT.min !== null && SAT.min !== 0 && SAT.min !== undefined) ||
      (SAT.avg !== null && SAT.avg !== 0 && SAT.avg !== undefined)
    );
  })();

  const hasValidACT = (() => {
    const ACT = safeGet(() => university.admissions.ACT, null);
    if (!ACT) return false;

    return (
      (ACT.perc25 !== null && ACT.perc25 !== 0 && ACT.perc25 !== undefined) ||
      (ACT.perc50 !== null && ACT.perc50 !== 0 && ACT.perc50 !== undefined) ||
      (ACT.perc75 !== null && ACT.perc75 !== 0 && ACT.perc75 !== undefined) ||
      (ACT.min !== null && ACT.min !== 0 && ACT.min !== undefined) ||
      (ACT.avg !== null && ACT.avg !== 0 && ACT.avg !== undefined)
    );
  })();

  const hasValidCGPA = (() => {
    const CGPA = safeGet(() => university.admissions.CGPA, null);
    if (!CGPA) return false;

    return (
      (CGPA.perc25 !== null &&
        CGPA.perc25 !== 0 &&
        CGPA.perc25 !== undefined) ||
      (CGPA.perc50 !== null &&
        CGPA.perc50 !== 0 &&
        CGPA.perc50 !== undefined) ||
      (CGPA.perc75 !== null &&
        CGPA.perc75 !== 0 &&
        CGPA.perc75 !== undefined) ||
      (CGPA.min !== null && CGPA.min !== 0 && CGPA.min !== undefined) ||
      (CGPA.avg !== null && CGPA.avg !== 0 && CGPA.avg !== undefined)
    );
  })();

  // Special CGPA formatting for recommendations data (handles scaled values)
  const formatRecommendationCGPA = (
    min: number | null,
    avg: number | null,
    perc50: number | null,
    perc75: number | null
  ): string => {
    // Check if values are scaled (> 10 suggests scaled values)
    const isScaled = (val: number | null) => val !== null && val > 10;

    // Convert scaled values to 4.0 scale if needed
    const convertValue = (val: number | null) => {
      if (val === null || val === undefined) return null;
      if (val === 0) return null;
      if (isScaled(val)) {
        // Convert from scaled value (assuming 800 scale max) to 4.0 scale
        return Math.min(val / 200, 4.0);
      }
      return val;
    };

    const convertedMin = convertValue(min);
    const convertedAvg = convertValue(avg);
    const convertedPerc50 = convertValue(perc50);
    const convertedPerc75 = convertValue(perc75);

    return formatCGPARange(
      convertedMin,
      convertedAvg,
      convertedPerc50,
      convertedPerc75
    );
  };

  const hasValidDeadline = (() => {
    const deadline = safeGet(() => university.academics.deadline, null);
    if (!deadline) return false;

    return (
      (deadline.early_action != null && deadline.early_action !== "") ||
      (deadline.regular != null && deadline.regular !== "")
    );
  })();

  return (
    <div
      className={cn(
        "border rounded-lg p-4 shadow-xs transition border-t-4",
        isMobile ? "min-w-full w-full shrink-0 snap-center" : "",
        "flex flex-col h-full"
      )}
      style={{
        borderTopColor:
          matchPercentage >= 90
            ? "#10b981" // green-500
            : matchPercentage >= 75
              ? "#3b82f6" // blue-500
              : "#f59e0b", // amber-500
      }}
    >
      {/* University Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="h-12 w-12 relative rounded-xl overflow-hidden bg-gradient-to-br from-primary/10 to-secondary/10 ring-1 ring-border/20 shrink-0">
          {!logoError ? (
            <Image
              src={`/api/university-logo/${recommendation.university_id}`}
              alt={`${university.name} logo`}
              fill
              className="object-contain p-1"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="flex items-center justify-center h-full w-full">
              <GraduationCap className="h-6 w-6 text-primary/70" />
            </div>
          )}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-lg line-clamp-1">
              {safeGet(() => university.name, "University")}
            </h3>
            <Badge
              variant={
                matchPercentage >= 90
                  ? "default"
                  : matchPercentage >= 75
                    ? "default"
                    : "secondary"
              }
              className="ml-1"
            >
              {recommendation.classification || "N/A"}
            </Badge>
          </div>
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="h-3 w-3 mr-1 shrink-0" />
            <span className="line-clamp-1">{university.state}</span>
            <Badge variant="outline" className="ml-2 text-xs">
              {safeGet(() => university.academics.ownership, "Not available")}
            </Badge>
          </div>
        </div>
      </div>

      {/* Match score */}
      <div className="mb-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-muted-foreground">University Score</span>
          <span className="font-medium">
            {safeGet(() => recommendation.extra_data.university_score, 0)}
          </span>
        </div>
        <Progress
          value={recommendation.extra_data.university_score || 0}
          className="h-2"
          indicatorClassName={matchColor}
        />
      </div>

      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="academics">Academics</TabsTrigger>
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="match">Match</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/30 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">Type</p>
              <p className="font-medium">{university.academics.ownership}</p>
            </div>
            <div className="bg-muted/30 p-3 rounded-lg">
              <p className="text-xs text-muted-foreground">School Size</p>
              <p className="font-medium">
                {recommendation.extra_data.school_size
                  ? `${recommendation.extra_data.school_size.toLocaleString()} students`
                  : university.academics.school_size
                    ? `${university.academics.school_size.toLocaleString()} students`
                    : "N/A"}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader title="Key Statistics" />

            <div className="space-y-4">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-muted-foreground">
                    Admission Rate
                  </span>
                  <span className="text-sm font-medium">
                    {university.academics.admission_rate != null
                      ? formatPercentage(university.academics.admission_rate)
                      : "Not available"}
                  </span>
                </div>
                <Progress
                  indicatorClassName="bg-primary"
                  value={university.academics.admission_rate || 0}
                  max={100}
                  className="h-2"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-sm text-muted-foreground">
                    Graduation Rate
                  </span>
                  <span className="text-sm font-medium">
                    {university.academics.graduation_rate
                      ? formatPercentage(university.academics.graduation_rate)
                      : "Not available"}
                  </span>
                </div>
                {university.academics.graduation_rate && (
                  <Progress
                    value={university.academics.graduation_rate}
                    max={100}
                    className="h-2 bg-muted [&>div]:bg-green-500"
                  />
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Academics Tab */}
        <TabsContent value="academics" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader title="Test Scores" />

            <div className="grid grid-cols-3 gap-2">
              {hasValidSAT ? (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    SAT Range
                  </p>
                  <p className="text-sm font-semibold text-primary">
                    {formatScoreRange(
                      safeGet(() => university.admissions.SAT.min, null),
                      safeGet(() => university.admissions.SAT.avg, null),
                      safeGet(() => university.admissions.SAT.perc50, null),
                      safeGet(() => university.admissions.SAT.perc75, null)
                    )}
                  </p>
                </div>
              ) : (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    SAT Range
                  </p>
                  <p className="text-sm font-medium text-muted-foreground">
                    N/A
                  </p>
                </div>
              )}

              {hasValidACT ? (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    ACT Range
                  </p>
                  <p className="text-sm font-semibold text-primary">
                    {formatScoreRange(
                      safeGet(() => university.admissions.ACT.min, null),
                      safeGet(() => university.admissions.ACT.avg, null),
                      safeGet(() => university.admissions.ACT.perc50, null),
                      safeGet(() => university.admissions.ACT.perc75, null)
                    )}
                  </p>
                </div>
              ) : (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    ACT Range
                  </p>
                  <p className="text-sm font-medium text-muted-foreground">
                    N/A
                  </p>
                </div>
              )}

              {hasValidCGPA ? (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    GPA Range
                  </p>
                  <p className="text-sm font-semibold text-primary">
                    {formatRecommendationCGPA(
                      safeGet(() => university.admissions.CGPA.min, null),
                      safeGet(() => university.admissions.CGPA.avg, null),
                      safeGet(() => university.admissions.CGPA.perc50, null),
                      safeGet(() => university.admissions.CGPA.perc75, null)
                    )}
                  </p>
                </div>
              ) : (
                <div className="bg-muted/30 p-2 rounded-lg">
                  <p className="text-xs text-muted-foreground mb-1">
                    GPA Range
                  </p>
                  <p className="text-sm font-medium text-muted-foreground">
                    N/A
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader title="Application" />

            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Test Optional
                </span>
                <span className="text-sm font-medium">
                  {university.admissions.optional !== undefined
                    ? university.admissions.optional
                      ? "Yes"
                      : "No"
                    : "Not available"}
                </span>
              </div>

              <div className="space-y-2 mt-3">
                <p className="text-sm font-medium">Deadlines</p>

                {safeGet(
                  () => university.academics.deadline.early_action,
                  null
                ) ? (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      Early Action
                    </span>
                    <span className="text-sm font-medium">
                      {university.academics.deadline.early_action}
                    </span>
                  </div>
                ) : null}

                {safeGet(() => university.academics.deadline.regular, null) ? (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      Regular Decision
                    </span>
                    <span className="text-sm font-medium">
                      {university.academics.deadline.regular}
                    </span>
                  </div>
                ) : null}

                {safeGet(() => university.academics.deadline.transfer, null) ? (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">
                      Transfer
                    </span>
                    <span className="text-sm font-medium">
                      {university.academics.deadline.transfer}
                    </span>
                  </div>
                ) : null}

                {!hasValidDeadline && (
                  <p className="text-sm text-muted-foreground">
                    No specific deadlines - Rolling admissions or open
                    enrollment
                  </p>
                )}
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Programs Tab */}
        <TabsContent value="programs" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader title="Academic Programs" />

            {recommendation.extra_data.programs &&
            recommendation.extra_data.programs.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto">
                {recommendation.extra_data.programs.map(
                  (program: any, index: number) => (
                    <div
                      key={index}
                      className="bg-muted/30 p-3 rounded-lg border-l-2 border-primary/30"
                    >
                      <h4 className="font-medium text-sm mb-1">
                        {program.name || program.title || program}
                      </h4>
                      {program.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {program.description}
                        </p>
                      )}
                      {program.department && (
                        <p className="text-xs text-primary mt-1">
                          Department: {program.department}
                        </p>
                      )}
                      {program.degree_type && (
                        <p className="text-xs text-muted-foreground">
                          {program.degree_type}
                        </p>
                      )}
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <BookOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm font-medium mb-1">
                  No Program Information
                </p>
                <p className="text-xs">
                  Program details are not available for this university in our
                  recommendations.
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Match Tab */}
        <TabsContent value="match" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader title="Why This College Matches Your Profile" />

            <div className="space-y-2 bg-muted/10 p-3 rounded-lg border">
              {safeGet(
                () => recommendation.extra_data.reason.length > 0,
                false
              ) ? (
                <ul className="list-disc pl-5 space-y-2">
                  {safeGet(() => recommendation.extra_data.reason, []).map(
                    (reason: string, index: number) => (
                      <li key={index} className="text-sm">
                        {reason}
                      </li>
                    )
                  )}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No specific reasons provided
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader title="Recommendations for You" />

            <div className="space-y-2 bg-muted/10 p-3 rounded-lg border">
              {safeGet(
                () => recommendation.extra_data.suggest.length > 0,
                false
              ) ? (
                <ul className="list-disc pl-5 space-y-2">
                  {safeGet(() => recommendation.extra_data.suggest, []).map(
                    (suggestion: string, index: number) => (
                      <li key={index} className="text-sm">
                        {suggestion}
                      </li>
                    )
                  )}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No specific suggestions provided
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader title="Match Indicators" />

            <div className="grid grid-cols-2 gap-3">
              <div
                className={`p-3 rounded-lg border ${
                  recommendation.extra_data.major_match
                    ? "bg-[hsl(var(--success))]/10"
                    : "bg-destructive/10"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <BookOpen
                    className={`h-4 w-4 ${
                      recommendation.extra_data.major_match
                        ? "text-[hsl(var(--success))]"
                        : "text-destructive"
                    }`}
                  />
                  <p className="text-sm font-medium">Major Match</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {recommendation.extra_data.major_match
                    ? "This college offers programs in your areas of interest."
                    : "This college may not have your preferred programs."}
                </p>
              </div>

              <div
                className={`p-3 rounded-lg border ${
                  recommendation.extra_data.location_match
                    ? "bg-[hsl(var(--success))]/10"
                    : "bg-destructive/10"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <MapPin
                    className={`h-4 w-4 ${
                      recommendation.extra_data.location_match
                        ? "text-[hsl(var(--success))]"
                        : "text-destructive"
                    }`}
                  />
                  <p className="text-sm font-medium">Location Match</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {recommendation.extra_data.location_match
                    ? "This college's location aligns with your preferences."
                    : "This college's location may not align with your preferences."}
                </p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {university.website && (
        <div className="mt-auto pt-4">
          <Link
            href={ensureUrlProtocol(university.website ?? undefined) || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full"
          >
            <Button className="w-full" variant="outline">
              Visit Website <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}

// Helper component for section headers
function SectionHeader({ title }: { title: string }) {
  return <h4 className="text-sm font-medium mb-2">{title}</h4>;
}
