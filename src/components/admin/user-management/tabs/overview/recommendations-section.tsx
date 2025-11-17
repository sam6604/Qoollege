"use client";

import {
  Calendar,
  GraduationCap,
  School,
  Loader2,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery } from "@tanstack/react-query";
import { getAllRecommendationsForUser } from "@/lib/actions/admin/recommendations";
import { RecommendationsHeaderActions, RecommendationDeleteButton } from "./recommendations-actions";
import { useState } from "react";

// Consistent date formatting to avoid hydration errors
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

interface RecommendationEntry {
  recommendation_id: string;
  status: string;
  status_details: {
    title: string;
    message: string;
    action?: string;
    is_success: boolean;
    is_error: boolean;
  };
  created_at: string;
  university_count: number;
  universities: Array<{
    university_id: string;
    user_score: number;
    classification: string;
    extra_data?: any;
    university: {
      id: string;
      name: string;
      state?: string;
      academics: any;
      admissions: any;
      website: string;
    };
  }>;
}

interface AllRecommendationsResponse {
  status: string;
  user_id: string;
  total_recommendations: number;
  recommendations: RecommendationEntry[];
}

interface RecommendationsSectionProps {
  userId: string;
  isActive?: boolean;
}

export default function RecommendationsSection({ userId, isActive = true }: RecommendationsSectionProps) {
  const [openRecommendations, setOpenRecommendations] = useState<Set<string>>(new Set());

  // Fetch all recommendations data using server action
  const {
    data: allRecommendationsData,
    isLoading: isLoadingRecommendations,
    refetch: refetchRecommendations,
    isRefetching,
  } = useQuery<AllRecommendationsResponse>({
    queryKey: ["allRecommendationsData", userId],
    queryFn: async () => {
      try {
        const result = await getAllRecommendationsForUser(userId);
        if (result?.error) {
          throw new Error(result.error.message || "Failed to fetch recommendations");
        }
        return result?.data as AllRecommendationsResponse;
      } catch (error) {
        console.error("Error fetching recommendations:", error);
        throw error;
      }
    },
    enabled: !!userId && isActive,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  // Handle refresh
  const handleRefresh = async () => {
    try {
      await refetchRecommendations();
    } catch (error) {
      throw error;
    }
  };

  // Handle accordion state
  const toggleRecommendation = (recommendationId: string) => {
    setOpenRecommendations((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(recommendationId)) {
        newSet.delete(recommendationId);
      } else {
        newSet.add(recommendationId);
      }
      return newSet;
    });
  };

  // Get status icon and color based on status details
  const getStatusDisplay = (
    statusDetails: RecommendationEntry["status_details"]
  ) => {
    if (statusDetails.is_success) {
      return {
        icon: <CheckCircle className="h-4 w-4 text-green-500" />,
        color: "text-green-700 bg-green-50 border-green-200",
        label: statusDetails.title,
      };
    } else if (statusDetails.is_error) {
      return {
        icon: <XCircle className="h-4 w-4 text-red-500" />,
        color: "text-red-700 bg-red-50 border-red-200",
        label: "Error",
      };
    } else if (statusDetails.title.includes("Warning")) {
      return {
        icon: <AlertCircle className="h-4 w-4 text-yellow-500" />,
        color: "text-yellow-700 bg-yellow-50 border-yellow-200",
        label: "Warning",
      };
    } else {
      return {
        icon: <Clock className="h-4 w-4 text-blue-500" />,
        color: "text-blue-700 bg-blue-50 border-blue-200",
        label: statusDetails.title || "Processing",
      };
    }
  };

  return (
    <Card className="shadow-sm border">
      <CardHeader className="py-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-blue-600" />
            College Recommendations&nbsp;
            {allRecommendationsData?.total_recommendations && (
              <Badge
                variant="secondary"
                className="bg-blue-50 text-blue-700 border-blue-200 text-xs"
              >
                {allRecommendationsData.total_recommendations}
              </Badge>
            )}
          </CardTitle>
          <RecommendationsHeaderActions
            userId={userId}
            allRecommendationsData={allRecommendationsData}
            isLoadingRecommendations={isLoadingRecommendations}
            isRefetching={isRefetching}
            onRefresh={handleRefresh}
            onRefetch={async () => { await refetchRecommendations(); }}
          />
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoadingRecommendations ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600 mr-2" />
            <span className="text-sm text-gray-600">
              Loading recommendations...
            </span>
          </div>
        ) : allRecommendationsData &&
          allRecommendationsData.recommendations.length > 0 ? (
          <div className="divide-y divide-gray-100">
            {allRecommendationsData.recommendations.map(
              (recommendation, index) => {
                const statusDisplay = getStatusDisplay(
                  recommendation.status_details
                );
                const isOpen = openRecommendations.has(
                  recommendation.recommendation_id
                );
                const hasUniversities =
                  recommendation.status_details.is_success &&
                  recommendation.universities.length > 0;

                return (
                  <Collapsible
                    key={recommendation.recommendation_id}
                    open={isOpen}
                    onOpenChange={() =>
                      toggleRecommendation(
                        recommendation.recommendation_id
                      )
                    }
                  >
                    <CollapsibleTrigger asChild>
                      <div className="w-full p-2 hover:bg-gray-50 cursor-pointer transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex items-center">
                              {isOpen ? (
                                <ChevronDown className="h-3 w-3 text-gray-500" />
                              ) : (
                                <ChevronRight className="h-3 w-3 text-gray-500" />
                              )}
                              <GraduationCap className="h-3 w-3 text-blue-600 ml-1" />
                            </div>

                            <div className="flex items-center gap-3">
                              <h3 className="text-xs font-semibold text-gray-900">
                                Rec #
                                {allRecommendationsData.recommendations
                                  .length - index}
                              </h3>
                              <Badge
                                variant="outline"
                                className={`${statusDisplay.color} border-0`}
                              >
                                <div className="flex items-center gap-1">
                                  {statusDisplay.icon}
                                  <span className="text-xs font-medium">
                                    {statusDisplay.label}
                                  </span>
                                </div>
                              </Badge>
                              <div className="flex items-center gap-4 text-xs text-gray-500">
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {formatDate(recommendation.created_at)}
                                </span>
                                {hasUniversities ? (
                                  <span className="flex items-center gap-1 font-medium">
                                    <School className="h-3 w-3" />
                                    {recommendation.university_count}
                                  </span>
                                ) : (
                                  <span className="text-xs text-gray-400">
                                    {recommendation.status_details.title}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Delete button for eligible recommendations */}
                          <RecommendationDeleteButton
                            recommendationId={recommendation.recommendation_id}
                            status={recommendation.status}
                            onDelete={() => {}} // This will be handled by the parent component
                            isDeleting={false} // This will be handled by the parent component
                          />
                        </div>
                      </div>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      <div className="border-t border-gray-100 bg-gray-50/30">
                        {hasUniversities ? (
                          <div className="p-2">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="text-xs font-medium text-gray-700 py-2">
                                    University
                                  </TableHead>
                                  <TableHead className="text-xs font-medium text-gray-700 py-2">
                                    Academics
                                  </TableHead>
                                  <TableHead className="text-xs font-medium text-gray-700 py-2">
                                    Geography
                                  </TableHead>
                                  <TableHead className="text-xs font-medium text-gray-700 py-2">
                                    Non-academic
                                  </TableHead>
                                  <TableHead className="text-xs font-medium text-gray-700 py-2">
                                    Category
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {recommendation.universities.map(
                                  (uni, uniIndex) => (
                                    <TableRow
                                      key={uniIndex}
                                      className="bg-white hover:bg-gray-50"
                                    >
                                      <TableCell className="py-2">
                                        <div
                                          className="text-xs text-gray-900"
                                          title={uni.university.name}
                                        >
                                          {uni.university.name} (
                                          {uni.university.state || "N/A"})
                                        </div>
                                      </TableCell>
                                      <TableCell className="py-2">
                                        {uni.extra_data ? (
                                          <span className="text-xs">
                                            <span
                                              className={`${uni.extra_data.major_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .major_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Major
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.gpa_requirement_met ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .gpa_requirement_met
                                                ? "✓"
                                                : "✗"}{" "}
                                              GPA
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.sat_requirement_met ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .sat_requirement_met
                                                ? "✓"
                                                : "✗"}{" "}
                                              SAT
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.act_requirement_met ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .act_requirement_met
                                                ? "✓"
                                                : "✗"}{" "}
                                              ACT
                                            </span>
                                          </span>
                                        ) : (
                                          <span className="text-xs text-gray-400">
                                            -
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="py-2">
                                        {uni.extra_data ? (
                                          <span className="text-xs">
                                            <span
                                              className={`${uni.extra_data.location_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .location_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Location
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.campus_size_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .campus_size_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Size
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.school_type_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .school_type_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Type
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.campus_setting_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .campus_setting_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Setting
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.course_rigor_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .course_rigor_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Rigor
                                            </span>
                                          </span>
                                        ) : (
                                          <span className="text-xs text-gray-400">
                                            -
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="py-2">
                                        {uni.extra_data ? (
                                          <span className="text-xs">
                                            <span
                                              className={`${uni.extra_data.athletics_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .athletics_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Athletics
                                            </span>{" "}
                                            <span
                                              className={`${uni.extra_data.extracurricular_match ? "text-green-600" : "text-red-600"}`}
                                            >
                                              {uni.extra_data
                                                .extracurricular_match
                                                ? "✓"
                                                : "✗"}{" "}
                                              Extracurricular
                                            </span>
                                          </span>
                                        ) : (
                                          <span className="text-xs text-gray-400">
                                            -
                                          </span>
                                        )}
                                      </TableCell>
                                      <TableCell className="py-2">
                                        <div
                                          className="text-xs text-gray-900"
                                          title={uni.university.name}
                                        >
                                          <Badge
                                            variant="outline"
                                            className={`text-xs font-medium ml-2 ${
                                              uni.classification ===
                                              "Safety"
                                                ? "bg-green-50 text-green-700 border-green-200"
                                                : uni.classification ===
                                                    "Target"
                                                  ? "bg-yellow-50 text-yellow-700 border-yellow-200"
                                                  : uni.classification ===
                                                      "Reach"
                                                    ? "bg-red-50 text-red-700 border-red-200"
                                                    : "bg-gray-50 text-gray-700 border-gray-200"
                                            }`}
                                          >
                                            {uni.classification}
                                          </Badge>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                  )
                                )}
                              </TableBody>
                            </Table>
                          </div>
                        ) : (
                          <div className="p-3">
                            <Alert
                              className={`${
                                recommendation.status_details.is_error
                                  ? "border-red-200 bg-red-50"
                                  : recommendation.status_details.title.includes(
                                        "Warning"
                                      )
                                    ? "border-yellow-200 bg-yellow-50"
                                    : "border-blue-200 bg-blue-50"
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                {statusDisplay.icon}
                                <div className="flex-1">
                                  <AlertTitle className="text-sm font-medium mb-1">
                                    {recommendation.status_details.title}
                                  </AlertTitle>
                                  <AlertDescription className="text-xs text-gray-600">
                                    {
                                      recommendation.status_details
                                        .message
                                    }
                                    {recommendation.status_details
                                      .action && (
                                      <>
                                        <br />
                                        <span className="font-medium mt-1 inline-block">
                                          Action needed:{" "}
                                          {
                                            recommendation.status_details
                                              .action
                                          }
                                        </span>
                                      </>
                                    )}
                                  </AlertDescription>
                                </div>
                              </div>
                            </Alert>
                          </div>
                        )}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              }
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <GraduationCap className="h-6 w-6 text-gray-300 mx-auto mb-2" />
            <h3 className="text-sm font-medium text-gray-900 mb-1">
              No recommendations yet
            </h3>
            <p className="text-xs text-gray-500">
              Recommendations will appear here once generated.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

