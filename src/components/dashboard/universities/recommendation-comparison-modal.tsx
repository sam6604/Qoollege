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
import type { UniversityRecommendation } from "@/types/recommendation";
import Image from "next/image";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ensureUrlProtocol } from "@/lib/utils";

interface RecommendationComparisonModalProps {
  recommendations: UniversityRecommendation[];
  isOpen: boolean;
  onClose: () => void;
}

export function RecommendationComparisonModal({
  recommendations,
  isOpen,
  onClose,
}: RecommendationComparisonModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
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
  recommendation: UniversityRecommendation;
  isMobile: boolean;
  index?: number;
  total?: number;
}

function RecommendationComparisonCard({
  recommendation,
  isMobile,
  index,
  total,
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

  // Helper function to format currency
  const formatCurrency = (amount: number | undefined | null) => {
    if (amount === undefined || amount === null) return "Not available";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Helper function to format percentage
  const formatPercentage = (value: number) => {
    const adjustedValue = value < 1 ? value : value / 100;

    return new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 1,
    }).format(adjustedValue);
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
      (SAT.perc25 !== null && SAT.perc25 !== 0) ||
      (SAT.perc50 !== null && SAT.perc50 !== 0) ||
      (SAT.perc75 !== null && SAT.perc75 !== 0)
    );
  })();

  const hasValidACT = (() => {
    const ACT = safeGet(() => university.admissions.ACT, null);
    if (!ACT) return false;

    return (
      (ACT.perc25 !== null && ACT.perc25 !== 0) ||
      (ACT.perc50 !== null && ACT.perc50 !== 0) ||
      (ACT.perc75 !== null && ACT.perc75 !== 0)
    );
  })();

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
        <div className="h-12 w-12 relative rounded-lg overflow-hidden bg-muted shrink-0 border shadow-xs">
          {!logoError ? (
            <Image
              src={`/api/university-logo/${university.id}`}
              alt={`${university.name} logo`}
              fill
              className="object-contain p-1"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="flex items-center justify-center h-full w-full">
              <School className="h-6 w-6 text-muted-foreground" />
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

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="academics">Academics</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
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
              <p className="text-xs text-muted-foreground">Website</p>
              {university.website ? (
                <a
                  href={
                    ensureUrlProtocol(university.website ?? undefined) || "#"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1 font-medium text-sm"
                >
                  Visit <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="font-medium">Not available</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<GraduationCap className="h-4 w-4" />}
              title="Key Statistics"
            />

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
                    indicatorClassName="bg-[hsl(var(--success))]"
                    value={university.academics.graduation_rate * 100}
                    max={100}
                    className="h-2"
                  />
                )}
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  In-State Cost
                </span>
                <span className="text-sm font-medium">
                  {formatCurrency(
                    university.academics.cost_per_credit.in_state
                  )}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Out-of-State Cost
                </span>
                <span className="text-sm font-medium">
                  {formatCurrency(
                    university.academics.cost_per_credit.out_of_state
                  )}
                </span>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Academics Tab */}
        <TabsContent value="academics" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<BookOpen className="h-4 w-4" />}
              title="Test Scores"
            />

            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium mb-2">SAT Scores</p>
                {hasValidSAT ? (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-accent/10 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        25th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.SAT?.perc25 ?? "N/A"}
                      </p>
                    </div>
                    <div className="bg-accent/15 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">Median</p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.SAT?.perc50 ?? "N/A"}
                      </p>
                    </div>
                    <div className="bg-accent/10 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        75th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.SAT?.perc75 ?? "N/A"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No SAT data available
                  </p>
                )}
                <div className="flex justify-between mt-1">
                  <span className="text-xs text-muted-foreground">
                    Range: {safeGet(() => university.admissions.SAT.min, 0)}-
                    {safeGet(() => university.admissions.SAT.perc75, 0)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Avg: {safeGet(() => university.admissions.SAT.avg, 0)}
                  </span>
                </div>
              </div>

              {hasValidACT && (
                <div>
                  <p className="text-sm font-medium mb-2">ACT Scores</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-primary/10 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        25th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.ACT?.perc25 ?? "N/A"}
                      </p>
                    </div>
                    <div className="bg-primary/15 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">Median</p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.ACT?.perc50 ?? "N/A"}
                      </p>
                    </div>
                    <div className="bg-primary/10 p-2 rounded-lg">
                      <p className="text-xs text-muted-foreground">
                        75th Percentile
                      </p>
                      <p className="text-sm font-medium">
                        {university?.admissions?.ACT?.perc75 ?? "N/A"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<Trophy className="h-4 w-4" />}
              title="Application"
            />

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

              {hasValidDeadline && (
                <div className="space-y-2 mt-3">
                  <p className="text-sm font-medium">Deadlines</p>

                  {safeGet(
                    () => university.academics.deadline.early_action,
                    null
                  ) && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        Early Action
                      </span>
                      <span className="text-sm font-medium">
                        {university.academics.deadline.early_action}
                      </span>
                    </div>
                  )}

                  {safeGet(
                    () => university.academics.deadline.regular,
                    null
                  ) && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">
                        Regular Decision
                      </span>
                      <span className="text-sm font-medium">
                        {university.academics.deadline.regular}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* Admissions Tab */}
        <TabsContent value="admissions" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<BarChart3 className="h-4 w-4" />}
              title="Admission Details"
            />

            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Admission Rate
                </span>
                <span className="text-sm font-medium">
                  {university.academics.admission_rate != null
                    ? formatPercentage(university.academics.admission_rate)
                    : "Not available"}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Your User Score
                </span>
                <span className="text-sm font-medium">
                  {recommendation.user_score}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  University Score
                </span>
                <span className="text-sm font-medium">
                  {recommendation.extra_data.university_score}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">
                  Academic Score
                </span>
                <span className="text-sm font-medium">
                  {recommendation.extra_data.academic_score}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <SectionHeader
              icon={<DollarSign className="h-4 w-4" />}
              title="Cost Information"
            />

            <div className="space-y-4">
              <div className="bg-linear-to-r from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 p-3 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  In-State Cost per Credit
                </p>
                <p className="text-base font-medium">
                  {formatCurrency(
                    university.academics.cost_per_credit.in_state
                  )}
                </p>
              </div>

              <div className="bg-linear-to-r from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 p-3 rounded-lg">
                <p className="text-xs text-muted-foreground">
                  Out-of-State Cost per Credit
                </p>
                <p className="text-base font-medium">
                  {formatCurrency(
                    university.academics.cost_per_credit.out_of_state
                  )}
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Match Tab */}
        <TabsContent value="match" className="space-y-4">
          <div className="space-y-3">
            <SectionHeader
              icon={<Award className="h-4 w-4" />}
              title="Why This College Matches Your Profile"
            />

            <div className="space-y-2 bg-muted/10 p-3 rounded-lg border">
              {safeGet(
                () => recommendation.extra_data.reason.length > 0,
                false
              ) ? (
                <ul className="list-disc pl-5 space-y-2">
                  {safeGet(() => recommendation.extra_data.reason, []).map(
                    (reason, index) => (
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
            <SectionHeader
              icon={<Lightbulb className="h-4 w-4" />}
              title="Recommendations for You"
            />

            <div className="space-y-2 bg-muted/10 p-3 rounded-lg border">
              {safeGet(
                () => recommendation.extra_data.suggest.length > 0,
                false
              ) ? (
                <ul className="list-disc pl-5 space-y-2">
                  {safeGet(() => recommendation.extra_data.suggest, []).map(
                    (suggestion, index) => (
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
            <SectionHeader
              icon={<CheckCircle className="h-4 w-4" />}
              title="Match Indicators"
            />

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
function SectionHeader({
  icon,
  title,
}: {
  icon: React.ReactNode;
  title: string;
}) {
  return (
    <div className="flex items-center gap-2 font-medium mb-2">
      {icon}
      <h4 className="text-sm">{title}</h4>
    </div>
  );
}
