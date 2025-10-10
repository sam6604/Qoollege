"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import toast from "react-hot-toast";
import {
  Loader2,
  Search,
  RefreshCw,
  User,
  Calendar,
  Hash,
  BookOpen,
  AlertCircle,
  CheckCircle,
  Clock,
  ChevronDown,
  Trash2,
  RotateCcw,
  Eraser,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { fetchWithAuth } from "@/lib/api";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface UserInfo {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface University {
  id: string;
  name: string;
  state?: string;
}

interface UniversityRecommendation {
  university_id: string;
  user_score: number;
  classification: string;
  university: University;
}

interface StatusDetails {
  title: string;
  message: string;
  action?: string;
  is_success: boolean;
  is_error: boolean;
}

interface Recommendation {
  recommendation_id: string;
  status: string;
  status_details: StatusDetails;
  created_at: string;
  user: UserInfo;
  university_count: number;
  universities: UniversityRecommendation[];
}

interface ApiResponse {
  status: string;
  total_recommendations: number;
  returned_count: number;
  offset: number;
  limit: number;
  search?: string;
  recommendations: Recommendation[];
}

const getStatusBadgeVariant = (statusDetails: StatusDetails) => {
  if (statusDetails.is_success) return "success";
  if (statusDetails.is_error) return "destructive";
  return "secondary";
};

const getStatusIcon = (statusDetails: StatusDetails) => {
  if (statusDetails.is_success) return <CheckCircle className="h-4 w-4" />;
  if (statusDetails.is_error) return <AlertCircle className="h-4 w-4" />;
  return <Clock className="h-4 w-4" />;
};

const getClassificationColor = (classification: string) => {
  switch (classification.toLowerCase()) {
    case "safety":
      return "bg-green-100 text-green-800 border-green-200";
    case "target":
      return "bg-blue-100 text-blue-800 border-blue-200";
    case "reach":
      return "bg-orange-100 text-orange-800 border-orange-200";
    case "match":
      return "bg-purple-100 text-purple-800 border-purple-200";
    default:
      return "bg-gray-100 text-gray-800 border-gray-200";
  }
};

interface StatusCount {
  [key: string]: number;
}

interface StatusStatsResponse {
  status: string;
  total_recommendations: number;
  status_counts_all: StatusCount;
  status_counts_recent: StatusCount;
  recent_hours: number;
}

export default function AdminRecommendationsPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [totalRecommendations, setTotalRecommendations] = useState(0);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [limit] = useState(20);
  const [statusCounts24h, setStatusCounts24h] = useState<StatusCount>({});
  const [statusCountsAll, setStatusCountsAll] = useState<StatusCount>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [retriggeringId, setRetriggeringId] = useState<string | null>(null);
  const [isCleaningUp, setIsCleaningUp] = useState(false);
  const [cleanupProgress, setCleanupProgress] = useState({
    current: 0,
    total: 0,
  });

  const fetchStatusStats = useCallback(async () => {
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/recommendations/admin/status-stats?hours=24`,
        {
          method: "GET",
        }
      );

      if (response.ok) {
        const data: StatusStatsResponse = await response.json();
        setStatusCounts24h(data.status_counts_recent);
        setStatusCountsAll(data.status_counts_all);
      }
    } catch (error) {
      console.error("Error fetching status statistics:", error);
    }
  }, []);

  const canDeleteRecommendation = (recommendation: Recommendation) => {
    const protectedStatuses = [
      "Recommendations Ready",
      "Enhanced Recommendations Ready",
      "Starting Recommendations",
      "Processing",
      "Retrying",
    ];
    return !protectedStatuses.includes(recommendation.status_details.title);
  };

  const handleDeleteRecommendation = async (recommendationId: string) => {
    if (
      !confirm(
        "Are you sure you want to delete this recommendation? This action cannot be undone."
      )
    ) {
      return;
    }

    try {
      setDeletingId(recommendationId);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/recommendations/admin/delete/${recommendationId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Failed to delete recommendation");
      }

      toast.success("Recommendation deleted successfully");
      fetchRecommendations(currentPage, searchTerm); // Refresh the list
    } catch (error: any) {
      console.error("Error deleting recommendation:", error);
      toast.error(error.message || "Failed to delete recommendation");
    } finally {
      setDeletingId(null);
    }
  };

  const handleRetriggerRecommendation = async (
    userId: string,
    userName: string
  ) => {
    if (
      !confirm(
        `Re-trigger recommendations for ${userName}? This will create a new recommendation request.`
      )
    ) {
      return;
    }

    try {
      setRetriggeringId(userId);
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/recommendations/admin/trigger?user_id=${userId}`,
        {
          method: "POST",
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(error || "Failed to trigger recommendation");
      }

      toast.success(`New recommendation triggered for ${userName}`);
      // Refresh after a small delay to allow the new recommendation to be created
      setTimeout(() => {
        fetchRecommendations(currentPage, searchTerm);
      }, 1000);
    } catch (error: any) {
      console.error("Error triggering recommendation:", error);
      toast.error(error.message || "Failed to trigger recommendation");
    } finally {
      setRetriggeringId(null);
    }
  };

  const handleBulkCleanup = async () => {
    // Get list of deletable recommendations from current loaded data
    const deletableRecommendations = recommendations.filter((rec) =>
      canDeleteRecommendation(rec)
    );

    if (deletableRecommendations.length === 0) {
      toast.error("No recommendations eligible for cleanup on current page");
      return;
    }

    const confirmMessage = `This will delete ${deletableRecommendations.length} eligible recommendations from the current page. This action cannot be undone. Continue?`;
    if (!confirm(confirmMessage)) {
      return;
    }

    setIsCleaningUp(true);
    setCleanupProgress({ current: 0, total: deletableRecommendations.length });

    let successCount = 0;
    let failureCount = 0;

    for (let i = 0; i < deletableRecommendations.length; i++) {
      const recommendation = deletableRecommendations[i];
      setCleanupProgress({
        current: i + 1,
        total: deletableRecommendations.length,
      });

      try {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/recommendations/admin/delete/${recommendation.recommendation_id}`,
          {
            method: "DELETE",
          }
        );

        if (response.ok) {
          successCount++;
        } else {
          console.error(
            `Failed to delete recommendation ${recommendation.recommendation_id}`
          );
          failureCount++;
        }
      } catch (error) {
        console.error(
          `Error deleting recommendation ${recommendation.recommendation_id}:`,
          error
        );
        failureCount++;
      }

      // Small delay between requests to avoid overwhelming the server
      if (i < deletableRecommendations.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    setIsCleaningUp(false);
    setCleanupProgress({ current: 0, total: 0 });

    // Show results
    if (successCount > 0) {
      toast.success(
        `Cleanup completed: ${successCount} recommendations deleted${failureCount > 0 ? `, ${failureCount} failed` : ""}`
      );
    } else {
      toast.error(`Cleanup failed: Unable to delete any recommendations`);
    }

    // Refresh the list
    fetchRecommendations(currentPage, searchTerm);
  };

  const fetchRecommendations = useCallback(
    async (page = 1, search = "") => {
      try {
        setIsLoading(true);
        const offset = (page - 1) * limit;

        // Build the URL with search parameter
        const searchParam = search.trim()
          ? `&search=${encodeURIComponent(search.trim())}`
          : "";

        // Fetch recommendations and status stats in parallel
        const [recommendationsResponse] = await Promise.all([
          fetchWithAuth(
            `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/recommendations/admin/all-recommendations?limit=${limit}&offset=${offset}${searchParam}`,
            {
              method: "GET",
            }
          ),
          fetchStatusStats(), // Fetch comprehensive status stats
        ]);

        if (!recommendationsResponse.ok) {
          if (recommendationsResponse.status === 403) {
            toast.error(
              "You don't have permission to view all recommendations"
            );
          } else {
            toast.error("Failed to fetch recommendations");
          }
          return;
        }

        const data: ApiResponse = await recommendationsResponse.json();

        setRecommendations(data.recommendations);
        setTotalRecommendations(data.total_recommendations);
        setFilteredTotal(data.total_recommendations); // Backend handles filtering, so this is the filtered total

        toast.success(
          `Loaded ${data.returned_count} recommendations${search.trim() ? ` (filtered)` : ""}`
        );
      } catch (error) {
        console.error("Error fetching recommendations:", error);
        toast.error("Failed to fetch recommendations");
      } finally {
        setIsLoading(false);
      }
    },
    [limit, fetchStatusStats]
  );

  useEffect(() => {
    fetchRecommendations(currentPage, searchTerm);
  }, [currentPage, fetchRecommendations, searchTerm]);

  const handleSearch = () => {
    setCurrentPage(1); // Reset to first page when searching
    fetchRecommendations(1, searchTerm);
  };

  const handleRefresh = () => {
    fetchRecommendations(currentPage, searchTerm);
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const totalPages = Math.ceil(totalRecommendations / limit);

  return (
    <div className="container mx-auto p-4 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            All Recommendations
          </h1>
          <p className="text-sm text-muted-foreground">
            {searchTerm.trim() ? (
              <>
                Search: "{searchTerm}" • {totalRecommendations} found • Page{" "}
                {currentPage} of {totalPages}
              </>
            ) : (
              <>
                System-wide view • {totalRecommendations} total • Page{" "}
                {currentPage} of {totalPages}
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={handleBulkCleanup}
            variant="destructive"
            size="sm"
            disabled={isLoading || isCleaningUp}
          >
            {isCleaningUp ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Eraser className="h-4 w-4 mr-2" />
            )}
            {isCleaningUp
              ? `Cleaning ${cleanupProgress.current}/${cleanupProgress.total}`
              : "Cleanup"}
          </Button>

          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            disabled={isLoading || isCleaningUp}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Compact Search */}
      <div className="flex gap-2">
        <Input
          placeholder="Search users, statuses, universities..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && handleSearch()}
          className="flex-1"
        />
        <Button onClick={handleSearch} size="sm" disabled={isLoading}>
          <Search className="h-4 w-4" />
        </Button>
      </div>

      {/* Status Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Card className="p-3">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              All-Time Status Counts
            </h3>
            <div className="flex flex-wrap gap-1">
              {Object.entries(statusCountsAll).length > 0 ? (
                Object.entries(statusCountsAll)
                  .sort(([, a], [, b]) => b - a) // Sort by count descending
                  .map(([status, count]) => (
                    <Badge key={status} variant="outline" className="text-xs">
                      {status}: {count}
                    </Badge>
                  ))
              ) : (
                <p className="text-xs text-muted-foreground">
                  No recommendations yet
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-3">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              Last 24 Hours
            </h3>
            <div className="flex flex-wrap gap-1">
              {Object.entries(statusCounts24h).length > 0 ? (
                Object.entries(statusCounts24h)
                  .sort(([, a], [, b]) => b - a) // Sort by count descending
                  .map(([status, count]) => (
                    <Badge key={status} variant="secondary" className="text-xs">
                      {status}: {count}
                    </Badge>
                  ))
              ) : (
                <p className="text-xs text-muted-foreground">
                  No recent recommendations
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-3">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              Current Page Cleanup
            </h3>
            <div className="flex items-center gap-2">
              {!isLoading ? (
                <>
                  <Badge variant="destructive" className="text-xs">
                    {
                      recommendations.filter((rec) =>
                        canDeleteRecommendation(rec)
                      ).length
                    }{" "}
                    eligible for cleanup
                  </Badge>
                  <p className="text-xs text-muted-foreground">
                    of {recommendations.length} shown
                  </p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">Loading...</p>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Cleanup Progress Bar */}
      {isCleaningUp && (
        <Card className="p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">
                Cleaning up recommendations...
              </h3>
              <Badge variant="secondary" className="text-xs">
                {cleanupProgress.current} of {cleanupProgress.total}
              </Badge>
            </div>
            <Progress
              value={(cleanupProgress.current / cleanupProgress.total) * 100}
              className="w-full h-2"
            />
            <p className="text-xs text-muted-foreground">
              Deleting recommendation {cleanupProgress.current} of{" "}
              {cleanupProgress.total}. Please wait...
            </p>
          </div>
        </Card>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin" />
          <span className="ml-2">Loading recommendations...</span>
        </div>
      )}

      {/* Recommendations Accordion */}
      {!isLoading && (
        <div className="space-y-2">
          {recommendations.length === 0 ? (
            <Card className="p-4">
              <div className="text-center">
                <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium">No recommendations found</p>
                <p className="text-sm text-muted-foreground">
                  {searchTerm
                    ? "Try adjusting your search criteria"
                    : "No recommendations exist in the system yet"}
                </p>
              </div>
            </Card>
          ) : (
            <Accordion type="single" collapsible className="space-y-1">
              {recommendations.map((recommendation) => (
                <AccordionItem
                  key={recommendation.recommendation_id}
                  value={recommendation.recommendation_id}
                  className="border rounded-lg px-4 py-2"
                >
                  <AccordionTrigger className="py-2 hover:no-underline">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 w-full pr-4">
                      <div className="flex items-center gap-3 text-left">
                        <User className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <div>
                          <p className="font-medium">
                            {recommendation.user.first_name}{" "}
                            {recommendation.user.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {recommendation.user.email} •{" "}
                            {formatDistanceToNow(
                              new Date(recommendation.created_at),
                              { addSuffix: true }
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-shrink-0">
                        <Badge
                          variant={
                            getStatusBadgeVariant(
                              recommendation.status_details
                            ) as any
                          }
                          className="flex items-center gap-1 text-xs"
                        >
                          {getStatusIcon(recommendation.status_details)}
                          {recommendation.status_details.title}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {recommendation.university_count}
                        </Badge>
                      </div>
                    </div>
                  </AccordionTrigger>

                  <AccordionContent className="pt-2 pb-3">
                    <div className="space-y-3">
                      {/* Action Buttons */}
                      <div className="flex items-center gap-1 p-2 bg-muted/30 rounded">
                        <Button
                          onClick={() =>
                            handleRetriggerRecommendation(
                              recommendation.user.id,
                              `${recommendation.user.first_name} ${recommendation.user.last_name}`
                            )
                          }
                          disabled={retriggeringId === recommendation.user.id}
                          size="sm"
                          variant="outline"
                          className="text-xs h-6 px-2 py-1"
                        >
                          {retriggeringId === recommendation.user.id ? (
                            <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" />
                          ) : (
                            <RotateCcw className="h-2.5 w-2.5 mr-1" />
                          )}
                          Re-trigger
                        </Button>

                        {canDeleteRecommendation(recommendation) && (
                          <Button
                            onClick={() =>
                              handleDeleteRecommendation(
                                recommendation.recommendation_id
                              )
                            }
                            disabled={
                              deletingId === recommendation.recommendation_id
                            }
                            size="sm"
                            variant="destructive"
                            className="text-xs h-6 px-2 py-1"
                          >
                            {deletingId === recommendation.recommendation_id ? (
                              <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" />
                            ) : (
                              <Trash2 className="h-2.5 w-2.5 mr-1" />
                            )}
                            Delete
                          </Button>
                        )}

                        {!canDeleteRecommendation(recommendation) && (
                          <p className="text-xs text-muted-foreground italic">
                            Cannot delete{" "}
                            {recommendation.status_details.is_success
                              ? "completed"
                              : "processing"}{" "}
                            recommendations
                          </p>
                        )}
                      </div>

                      {/* User Details */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 p-2 bg-muted/30 rounded text-xs">
                        <div>
                          👤 <strong>User ID:</strong> {recommendation.user.id}
                        </div>
                        <div>
                          📝 <strong>Rec ID:</strong>{" "}
                          {recommendation.recommendation_id.slice(-8)}
                        </div>
                      </div>

                      {/* Status Message */}
                      {recommendation.status_details.message && (
                        <p className="text-sm text-muted-foreground italic">
                          {recommendation.status_details.message}
                        </p>
                      )}

                      {/* Universities */}
                      {recommendation.universities.length > 0 && (
                        <div>
                          <h4 className="font-medium mb-2 text-sm">
                            Universities ({recommendation.universities.length}):
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                            {recommendation.universities.map((uni, index) => (
                              <div
                                key={index}
                                className="p-2 border rounded space-y-1 text-xs"
                              >
                                <div className="flex justify-between items-start">
                                  <p className="font-medium leading-tight text-sm">
                                    {uni.university.name}
                                  </p>
                                  <Badge
                                    className={`text-xs ${getClassificationColor(uni.classification)}`}
                                    variant="outline"
                                  >
                                    {uni.classification}
                                  </Badge>
                                </div>
                                <div className="flex justify-between items-center text-xs text-muted-foreground">
                                  <span>{uni.university.state || "—"}</span>
                                  <span className="font-medium">
                                    {uni.user_score.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>
      )}

      {/* Compact Pagination */}
      {!isLoading && recommendations.length > 0 && totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 py-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            Previous
          </Button>

          <div className="flex items-center gap-1">
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNumber;
              if (totalPages <= 5) {
                pageNumber = i + 1;
              } else if (currentPage <= 3) {
                pageNumber = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNumber = totalPages - 4 + i;
              } else {
                pageNumber = currentPage - 2 + i;
              }

              return (
                <Button
                  key={pageNumber}
                  variant={pageNumber === currentPage ? "default" : "outline"}
                  size="sm"
                  onClick={() => handlePageChange(pageNumber)}
                  className="w-8 h-8 p-0"
                >
                  {pageNumber}
                </Button>
              );
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
