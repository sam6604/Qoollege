"use client";

import { RefreshCw, Zap, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  triggerRecommendationForUser,
  deleteRecommendation,
} from "@/lib/actions/admin/recommendations";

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

interface RecommendationsActionsProps {
  userId: string;
  allRecommendationsData?: AllRecommendationsResponse;
  isLoadingRecommendations: boolean;
  isRefetching: boolean;
  onRefresh: () => Promise<void>;
  onRefetch: () => Promise<void>;
}

export default function RecommendationsActions({
  userId,
  allRecommendationsData,
  isLoadingRecommendations,
  isRefetching,
  onRefresh,
  onRefetch,
}: RecommendationsActionsProps) {
  const [isTriggeringRecommendation, setIsTriggeringRecommendation] = useState(false);
  const [isDeletingRecommendation, setIsDeletingRecommendation] = useState<string | null>(null);

  // Handle refresh
  const handleRefresh = async () => {
    try {
      await onRefresh();
      toast.success("Recommendations refreshed");
    } catch (error) {
      toast.error("Failed to refresh recommendations");
    }
  };

  // Handle trigger new recommendation
  const handleTriggerRecommendation = async () => {
    if (!userId) return;

    setIsTriggeringRecommendation(true);
    try {
      const result = await triggerRecommendationForUser(userId);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to trigger recommendation");
      }

      toast.success("New recommendation triggered successfully");

      // Immediately refresh recommendations after triggering
      await onRefetch();
    } catch (error: any) {
      console.error("Error triggering recommendation:", error);
      toast.error(error.message || "Failed to trigger recommendation");
    } finally {
      setIsTriggeringRecommendation(false);
    }
  };

  // Handle delete recommendation
  const handleDeleteRecommendation = async (recommendationId: string) => {
    setIsDeletingRecommendation(recommendationId);
    try {
      const result = await deleteRecommendation(recommendationId);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to delete recommendation");
      }

      toast.success(`Recommendation deleted successfully`);

      // Refresh recommendations after deleting
      await onRefetch();
    } catch (error: any) {
      console.error("Error deleting recommendation:", error);
      toast.error(error.message || "Failed to delete recommendation");
    } finally {
      setIsDeletingRecommendation(null);
    }
  };

  // Check if trigger should be disabled (latest recommendation is in progress or within 5 minutes)
  const shouldDisableTrigger = () => {
    if (
      !allRecommendationsData?.recommendations ||
      allRecommendationsData.recommendations.length === 0
    ) {
      return false;
    }

    const latestRecommendation = allRecommendationsData.recommendations[0];
    const processingStatuses = ["NEW", "PROCESSING", "PENDING_RETRY"];

    // Check if in progress
    if (processingStatuses.includes(latestRecommendation.status)) {
      return true;
    }

    // Check 5-minute cooldown
    const createdAt = new Date(latestRecommendation.created_at);
    const now = new Date();
    const timeDiff = now.getTime() - createdAt.getTime();
    const fiveMinutesInMs = 5 * 60 * 1000;

    return timeDiff < fiveMinutesInMs;
  };

  // Get trigger button tooltip text
  const getTriggerTooltipText = () => {
    if (
      !allRecommendationsData?.recommendations ||
      allRecommendationsData.recommendations.length === 0
    ) {
      return "Trigger new recommendation";
    }

    const latestRecommendation = allRecommendationsData.recommendations[0];
    const processingStatuses = ["NEW", "PROCESSING", "PENDING_RETRY"];

    if (processingStatuses.includes(latestRecommendation.status)) {
      return "Recommendation is currently being processed";
    }

    const createdAt = new Date(latestRecommendation.created_at);
    const now = new Date();
    const timeDiff = now.getTime() - createdAt.getTime();
    const fiveMinutesInMs = 5 * 60 * 1000;

    if (timeDiff < fiveMinutesInMs) {
      const remainingMs = fiveMinutesInMs - timeDiff;
      const remainingMinutes = Math.ceil(remainingMs / (60 * 1000));
      return `Please wait ${remainingMinutes} more minutes before triggering`;
    }

    return "Trigger new recommendation";
  };

  // Check if recommendation can be deleted (not completed, not processing)
  const canDeleteRecommendation = (status: string) => {
    const protectedStatuses = [
      "COMPLETED",
      "COMPLETED_WITH_ENRICHMENT",
      "NEW",
      "PROCESSING",
      "PENDING_RETRY",
    ];
    return !protectedStatuses.includes(status);
  };

  return {
    handleRefresh,
    handleTriggerRecommendation,
    handleDeleteRecommendation,
    isTriggeringRecommendation,
    isDeletingRecommendation,
    shouldDisableTrigger,
    getTriggerTooltipText,
    canDeleteRecommendation,
  };
}

export function RecommendationsHeaderActions({
  userId,
  allRecommendationsData,
  isLoadingRecommendations,
  isRefetching,
  onRefresh,
  onRefetch,
}: RecommendationsActionsProps) {
  const {
    handleRefresh,
    handleTriggerRecommendation,
    isTriggeringRecommendation,
    shouldDisableTrigger,
    getTriggerTooltipText,
  } = RecommendationsActions({
    userId,
    allRecommendationsData,
    isLoadingRecommendations,
    isRefetching,
    onRefresh,
    onRefetch,
  });

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={handleRefresh}
        disabled={isLoadingRecommendations || isRefetching}
        className="h-6 px-2 text-xs hover:bg-blue-50"
      >
        <RefreshCw
          className={`h-3 w-3 mr-1 ${isRefetching ? "animate-spin" : ""}`}
        />
        {isRefetching ? "Refreshing..." : "Refresh"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleTriggerRecommendation}
        disabled={
          isTriggeringRecommendation ||
          shouldDisableTrigger() ||
          isLoadingRecommendations
        }
        className="h-6 px-2 text-xs hover:bg-orange-50"
        title={getTriggerTooltipText()}
      >
        <Zap
          className={`h-3 w-3 mr-1 ${isTriggeringRecommendation ? "animate-pulse" : ""}`}
        />
        {isTriggeringRecommendation ? "Triggering..." : "Trigger"}
      </Button>
    </div>
  );
}

export function RecommendationDeleteButton({
  recommendationId,
  status,
  onDelete,
  isDeleting,
}: {
  recommendationId: string;
  status: string;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}) {
  const canDelete = (status: string) => {
    const protectedStatuses = [
      "COMPLETED",
      "COMPLETED_WITH_ENRICHMENT",
      "NEW",
      "PROCESSING",
      "PENDING_RETRY",
    ];
    return !protectedStatuses.includes(status);
  };

  if (!canDelete(status)) {
    return null;
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={(e) => {
        e.stopPropagation(); // Prevent accordion toggle
        onDelete(recommendationId);
      }}
      disabled={isDeleting}
      className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
      title="Delete recommendation"
    >
      {isDeleting ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <X className="h-3 w-3" />
      )}
    </Button>
  );
}
