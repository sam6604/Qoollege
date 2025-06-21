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
  ShieldCheck,
  Target,
  Mountain
} from "lucide-react";
import type { UniversityRecommendation } from "@/types/recommendation";
import toast from "react-hot-toast";

interface RecomUniversityCardProps {
  university: UniversityRecommendation;
  onToggleCompare: (id: string) => void;
  compareCount: number;
}

export function RecomUniversityCard({
  university,
  onToggleCompare,
  compareCount,
}: RecomUniversityCardProps) {
  const router = useRouter();
  const [logoError, setLogoError] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const getClassificationStyle = (classification: string) => {
    switch (classification.toLowerCase()) {
      case "safe":
        return {
          color: "bg-green-100 text-green-800",
          icon: <ShieldCheck className="w-4 h-4" />,
        };
      case "target":
        return {
          color: "bg-yellow-100 text-yellow-800",
          icon: <Target className="w-4 h-4" />,
        };
      case "reach":
        return {
          color: "bg-red-100 text-red-800",
          icon: <Mountain className="w-4 h-4" />,
        };
      default:
        return {
          color: "bg-gray-100 text-gray-800",
          icon: <Award className="w-4 h-4" />,
        };
    }
  };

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

  // Calculate match percentage
  const matchPercentage = Math.min(
    100,
    safeGet(() => university.user_score, 0)
  );
  // const matchColor =
  //   matchPercentage >= 90
  //     ? "bg-green-500"
  //     : matchPercentage >= 75
  //       ? "bg-blue-500"
  //       : "bg-amber-500";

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

  return (
    <Card className="overflow-hidden hover:shadow-md transition-shadow duration-200 border-t-[5px] relative   border-t-blue-500">
      {/* Match percentage badge - positioned absolutely in the top right */}
      {/* <div className="absolute top-3 right-4 z-10">
        <Badge
          variant={
            matchPercentage >= 90
              ? "success"
              : matchPercentage >= 75
              ? "default"
              : "secondary"
          }
          className="text-sm px-2.5 py-1 font-bold"
        >
          {Math.round(matchPercentage)}% Match
        </Badge>
      </div> */}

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
              <h3 className="font-semibold text-xl line-clamp-1 pr-24">
                {safeGet(() => university.university.name, "College")}
              </h3>
              {/* <div className="flex items-center text-sm text-muted-foreground mt-1">
                <MapPin className="h-3.5 w-3.5 mr-1" />
                <span>USA</span>
                <Badge variant="outline" className="ml-2 text-xs">
                  {safeGet(
                    () => university.university.academics.ownership,
                    "Not available"
                  )}
                </Badge>
              </div> */}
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

          {/* Match indicators */}
          <div className="flex flex-wrap gap-2 mb-5">
            {/* <Badge
              variant={
                university.extra_data.budget_match ? "outline" : "secondary"
              }
              className="flex items-center gap-1 py-1 px-3"
            >
              <DollarSign className="h-3.5 w-3.5" />
              <span className="mr-1">Budget:</span>
              {university.extra_data.budget_match ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-red-500" />
              )}
            </Badge> */}
            {/* <Badge
              variant={
                university.extra_data.location_match ? "outline" : "secondary"
              }
              className="flex items-center gap-1 py-1 px-3"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span className="mr-1">Location:</span>
              {university.extra_data.location_match ? (
                <CheckCircle className="h-3.5 w-3.5 text-green-500" />
              ) : (
                <XCircle className="h-3.5 w-3.5 text-red-500" />
              )}
            </Badge> */}
            {university.classification && (() => {
              const { color, icon } = getClassificationStyle(university.classification);
              return (
                <Badge
                  variant="outline"
                  className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${color}`}
                >
                  {icon}
                  <span className="capitalize">{university.classification}</span>
                </Badge>
              );
            })()}
          </div>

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
              {safeGet(
                () => university.extra_data.reason.length > 0,
                false
              ) && (
                  <div className="mb-5">
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-green-600" />
                      Why This College Matches Your Profile
                    </h4>
                    <ul className="list-disc pl-5 space-y-2">
                      {safeGet(() => university.extra_data.reason, []).map(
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
                )}

              {/* Programs */}
              {safeGet(
                () => university.extra_data.programs?.length > 0,
                false
              ) && (
                  <div className="mb-5">
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                      <Bookmark className="h-4 w-4 text-blue-600" />
                      Available Programs
                    </h4>
                    <ul className="list-disc pl-5 space-y-2">
                      {safeGet(() => university.extra_data.programs, []).map(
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
                )}

              {/* Suggestions */}
              {safeGet(
                () => university.extra_data.suggest.length > 0,
                false
              ) && (
                  <div>
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-1.5">
                      <Lightbulb className="h-4 w-4 text-amber-600" />
                      Recommendations for You
                    </h4>
                    <ul className="list-disc pl-5 space-y-2">
                      {safeGet(() => university.extra_data.suggest, []).map(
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
            className={`text-sm font-medium leading-none ${!university.isCompared && compareCount >= 3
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
