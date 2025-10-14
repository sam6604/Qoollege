"use client";

import {
  Calendar,
  GraduationCap,
  Copy,
  Check,
  Trash2,
  School,
  Loader2,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  RefreshCw,
  Zap,
  X,
} from "lucide-react";
import { AssignRolePopover } from "../assign-role-popover";
import { User } from "@/types/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useState, useTransition, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { useQuery } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  getAllRecommendationsForUser,
  getUserEducation,
  getUserPreferences,
  triggerRecommendationForUser,
  deleteRecommendation,
  deleteUser,
} from "@/lib/actions/admin/recommendations";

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

interface HighSchool {
  id: string;
  name: string | null;
  city?: string | null;
  state?: string | null;
}

interface EducationData {
  id: string;
  graduation_year?: number | null;
  cgpa?: number | null;
  sat?: number | null;
  act?: number | null;
  currently_studying: boolean;
  highschool?: HighSchool;
  owner_id: string;
}

interface EducationsResponse {
  data: EducationData[];
  count: number;
}

interface UserPreferences {
  majors?: string[];
  preferred_states?: string[];
  campus_size?: string;
  campus_setting?: string;
  school_type?: string;
  athletics?: string[];
  extracurriculars?: string[];
  max_tuition?: number;
  [key: string]: any;
}

export default function OverviewTab({
  userDetails,
  onUserDeleted,
  currentUserRoles,
  onRoleUpdate,
}: {
  userDetails: any; // Accept any user object with required fields
  onUserDeleted?: () => void;
  currentUserRoles?: string[];
  onRoleUpdate?: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: any) => void;
}) {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [openRecommendations, setOpenRecommendations] = useState<Set<string>>(
    new Set()
  );
  const [isPending, startTransition] = useTransition();
  
  // Optimistic state for user details and roles
  const [optimisticUserDetails, setOptimisticUserDetails] = useState(userDetails);
  
  // Sync optimistic state with actual userDetails when it changes
  useEffect(() => {
    setOptimisticUserDetails(userDetails);
  }, [userDetails]);
  
  // Handle optimistic role updates
  const handleOptimisticRoleUpdate = useCallback((rolesToAdd: string[], rolesToRemove: string[]) => {
    setOptimisticUserDetails((prev: any) => {
      const newRoles = [...(prev.roles || [])];
      
      // Remove roles
      rolesToRemove.forEach(role => {
        const index = newRoles.indexOf(role);
        if (index > -1) {
          newRoles.splice(index, 1);
        }
      });
      
      // Add roles
      rolesToAdd.forEach(role => {
        if (!newRoles.includes(role)) {
          newRoles.push(role);
        }
      });
      
      return {
        ...prev,
        roles: newRoles
      };
    });
  }, []);

  // Fetch all recommendations data using server action
  const {
    data: allRecommendationsData,
    isLoading: isLoadingRecommendations,
    refetch: refetchRecommendations,
    isRefetching,
  } = useQuery<AllRecommendationsResponse>({
    queryKey: ["allRecommendationsData", userDetails.id],
    queryFn: async () => {
      try {
        const result = await getAllRecommendationsForUser(userDetails.id);
        if (result?.error) {
          throw new Error(result.error.message || "Failed to fetch recommendations");
        }
        return result?.data as AllRecommendationsResponse;
      } catch (error) {
        console.error("Error fetching recommendations:", error);
        throw error;
      }
    },
    enabled: !!userDetails.id,
  });

  // Fetch education data using server action
  const { data: educationData, isLoading: isLoadingEducation } =
    useQuery<EducationsResponse>({
      queryKey: ["educationData", userDetails.id],
      queryFn: async () => {
        try {
          const result = await getUserEducation(userDetails.id);
          if (result?.error) {
            console.error("Education fetch error:", result.error.message);
            return { data: [], count: 0 };
          }
          return result?.data as EducationsResponse;
        } catch (error) {
          console.error("Error fetching education data:", error);
          return { data: [], count: 0 };
        }
      },
      enabled: !!userDetails.id,
    });

  // Fetch preferences data using server action
  const {
    data: preferencesData,
    isLoading: isLoadingPreferences,
    error: preferencesError,
  } = useQuery<UserPreferences>({
    queryKey: ["preferencesData", userDetails.id],
    queryFn: async () => {
      try {
        const result = await getUserPreferences(userDetails.id);
        if (result?.error) {
          console.error("Preferences fetch error:", result.error.message);
          return {};
        }
        return (result?.data || {}) as UserPreferences;
      } catch (error) {
        console.error("Error fetching preferences data:", error);
        return {};
      }
    },
    enabled: !!userDetails.id,
  });

  // Handle refresh
  const handleRefresh = async () => {
    try {
      await refetchRecommendations();
      toast.success("Recommendations refreshed");
    } catch (error) {
      toast.error("Failed to refresh recommendations");
    }
  };

  // Handle trigger new recommendation
  const [isTriggeringRecommendation, setIsTriggeringRecommendation] =
    useState(false);

  const handleTriggerRecommendation = async () => {
    if (!userDetails.id) return;

    setIsTriggeringRecommendation(true);
    try {
      const result = await triggerRecommendationForUser(userDetails.id);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to trigger recommendation");
      }

      toast.success("New recommendation triggered successfully");

      // Immediately refresh recommendations after triggering
      await refetchRecommendations();
    } catch (error: any) {
      console.error("Error triggering recommendation:", error);
      toast.error(error.message || "Failed to trigger recommendation");
    } finally {
      setIsTriggeringRecommendation(false);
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

  // Handle delete recommendation
  const [isDeletingRecommendation, setIsDeletingRecommendation] = useState<
    string | null
  >(null);

  const handleDeleteRecommendation = async (recommendationId: string) => {
    setIsDeletingRecommendation(recommendationId);
    try {
      const result = await deleteRecommendation(recommendationId);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to delete recommendation");
      }

      toast.success(`Recommendation deleted successfully`);

      // Refresh recommendations after deleting
      await refetchRecommendations();
    } catch (error: any) {
      console.error("Error deleting recommendation:", error);
      toast.error(error.message || "Failed to delete recommendation");
    } finally {
      setIsDeletingRecommendation(null);
    }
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

  const handleCopy = (text: string, type: "email" | "id") => {
    navigator.clipboard.writeText(text);
    if (type === "email") {
      setCopiedEmail(true);
      toast.success("Email copied to clipboard");
      setTimeout(() => setCopiedEmail(false), 2000);
    } else {
      setCopiedId(true);
      toast.success("User ID copied to clipboard");
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleDeleteUser = async () => {
    if (!userDetails?.id) return;

    setIsDeleting(true);
    try {
      const result = await deleteUser(userDetails.id);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to delete user");
      }

      toast.success("User deleted successfully");
      if (onUserDeleted) {
        onUserDeleted();
      }
    } catch (error: any) {
      console.error("Delete user error:", error);
      toast.error(error.message || "Failed to delete user");
    } finally {
      setIsDeleting(false);
    }
  };

  // Check if current user is superuser
  const isSuperuser = currentUserRoles?.includes("SUPERUSER");

  if (!userDetails) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <GraduationCap className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-600">No user selected</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-hidden">
      <ScrollArea className="h-full">
        <div className="p-2 space-y-4">
          {/* Role badges, Update Roles button, and Delete Button - Only visible to superusers */}
          {isSuperuser && (
            <div className="flex items-center justify-between">
              {/* Role badges */}
              <div className="flex flex-wrap gap-1">
                {optimisticUserDetails?.roles && optimisticUserDetails.roles.length > 0 ? (
                  optimisticUserDetails.roles.map((role: string) => (
                    <Badge
                      key={role}
                      variant="default"
                      className="text-xs px-2 py-1"
                    >
                      {role}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-gray-400">No roles</span>
                )}
              </div>

              {/* Update Roles and Delete User buttons */}
              <div className="flex items-center gap-2">
                <AssignRolePopover
                  userName={`${userDetails?.firstName || ''} ${userDetails?.lastName || ''}`.trim() || userDetails?.email || 'User'}
                  userId={userDetails?.id}
                  currentRoles={optimisticUserDetails?.roles || []}
                  onRoleUpdate={(rolesToAdd, rolesToRemove, isSuccess, updatedUser) => {
                    // Optimistic update
                    handleOptimisticRoleUpdate(rolesToAdd, rolesToRemove);
                    
                    // Call the parent update handler with the updated user
                    if (onRoleUpdate) {
                      onRoleUpdate(rolesToAdd, rolesToRemove, isSuccess, updatedUser);
                    }
                  }}
                />
                
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={Boolean(isDeleting)}
                      className="bg-red-500 hover:bg-red-600"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {isDeleting ? "Deleting..." : "Delete User"}
                    </Button>
                  </AlertDialogTrigger>
                <AlertDialogContent className="max-w-2xl">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-red-600">
                      Delete User
                    </AlertDialogTitle>
                    <div className="space-y-3 text-sm text-muted-foreground">
                      <div>
                        Are you sure you want to delete user{" "}
                        <strong>
                          {userDetails?.firstName} {userDetails?.lastName}
                        </strong>{" "}
                        ({userDetails?.email})?
                      </div>

                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <h4 className="font-semibold text-yellow-800 mb-2">
                          ⚠️ What will happen:
                        </h4>

                        <div className="space-y-2 text-sm">
                          <div>
                            <strong className="text-blue-700">
                              📚 Universities (Transferred to you):
                            </strong>
                            <ul className="ml-4 mt-1 text-gray-600">
                              <li>
                                • Universities assigned/approved by this user
                              </li>
                              <li>
                                • Universities created/updated by this user
                              </li>
                            </ul>
                          </div>

                          <div>
                            <strong className="text-red-700">
                              🗑️ Data to be Deleted:
                            </strong>
                            <ul className="ml-4 mt-1 text-gray-600">
                              <li>
                                • All tasks assigned to or created by this user
                              </li>
                              <li>• All tests created by this user</li>
                              <li>• All comments authored by this user</li>
                              <li>
                                • User's works, interests, education records
                              </li>
                              <li>• Chat messages, recommendations, roles</li>
                              <li>• PIQ submissions, test responses</li>
                              <li>• Parent-student relationships</li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      <div className="text-red-600 font-medium">
                        This action cannot be undone!
                      </div>
                    </div>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleDeleteUser}
                      className="bg-red-500 hover:bg-red-600"
                      disabled={Boolean(isDeleting)}
                    >
                      {isDeleting ? "Deleting..." : "Delete User"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              </div>
            </div>
          )}

          {/* First Row: 3 Columns Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* User Details Section */}
            <Card className="shadow-sm border h-fit">
              <CardContent className="p-4">
                <div className="space-y-2">
                  {/* User ID first */}
                  <div className="flex items-start justify-between group border-b pb-2 mb-3">
                    <span className="text-xs font-medium text-gray-600">
                      User ID:
                    </span>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-gray-900 font-mono break-all">
                        {userDetails?.id || "N/A"}
                      </span>
                      {userDetails?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleCopy(userDetails.id, "id")}
                        >
                          {copiedId ? (
                            <Check className="h-3 w-3 text-green-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Name:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {userDetails?.firstName} {userDetails?.lastName}
                    </span>
                  </div>

                  <div className="flex items-start justify-between group">
                    <span className="text-xs font-medium text-gray-600">
                      Email:
                    </span>
                    <div className="flex items-center gap-1 text-left">
                      <span className="text-xs text-gray-900 break-all">
                        {userDetails?.email || "N/A"}
                      </span>
                      {userDetails?.email && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() =>
                            handleCopy(userDetails.email, "email")
                          }
                        >
                          {copiedEmail ? (
                            <Check className="h-3 w-3 text-green-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Gender:
                    </span>
                    <span className="text-xs text-gray-900 text-left capitalize">
                      {userDetails?.gender || "N/A"}
                    </span>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Date of Birth:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {formatDate(userDetails?.dateOfBirth)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Phone:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {userDetails?.phoneNumber || "N/A"}
                    </span>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Parent Email:
                    </span>
                    <span className="text-xs text-gray-900 text-left break-all">
                      {userDetails?.parentEmail || "N/A"}
                    </span>
                  </div>

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Current Grade:
                    </span>
                    <span className="text-xs text-gray-900 text-left">
                      {userDetails?.currentGrade
                        ? `Grade ${userDetails.currentGrade}`
                        : "N/A"}
                    </span>
                  </div>

                  {userDetails?.stripeSubscriptionStatus && (
                    <div className="flex items-start justify-between">
                      <span className="text-xs font-medium text-gray-600">
                        Subscription:
                      </span>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          userDetails.stripeSubscriptionStatus ===
                          "active"
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {userDetails.stripeSubscriptionStatus}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start justify-between">
                    <span className="text-xs font-medium text-gray-600">
                      Account Status:
                    </span>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        userDetails?.isActive
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {userDetails?.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Education Section */}
            <Card className="shadow-sm border h-fit">
              <CardContent className="p-4">
                {isLoadingEducation ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-4 w-4 animate-spin text-gray-600 mr-2" />
                    <span className="text-xs text-gray-600">Loading...</span>
                  </div>
                ) : educationData && educationData.data.length > 0 ? (
                  <div className="space-y-4">
                    {educationData.data.map((education) => (
                      <div
                        key={education.id}
                        className="space-y-2 border-b border-gray-100 pb-3 last:border-b-0 last:pb-0"
                      >
                        {education.highschool && (
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-medium text-gray-600">
                              High School:
                            </span>
                            <span className="text-xs text-gray-900 text-left">
                              {education.highschool.name}
                              {education.highschool.city &&
                                education.highschool.state && (
                                  <span className="block text-gray-500">
                                    {education.highschool.city},{" "}
                                    {education.highschool.state}
                                  </span>
                                )}
                            </span>
                          </div>
                        )}

                        {education.graduation_year && (
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-medium text-gray-600">
                              Graduation Year:
                            </span>
                            <span className="text-xs text-gray-900 text-left">
                              {education.graduation_year}
                            </span>
                          </div>
                        )}

                        {education.cgpa && (
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-medium text-gray-600">
                              GPA:
                            </span>
                            <span className="text-xs text-gray-900 text-left">
                              {education.cgpa.toFixed(2)}
                            </span>
                          </div>
                        )}

                        {education.sat && (
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-medium text-gray-600">
                              SAT Score:
                            </span>
                            <span className="text-xs text-gray-900 text-left">
                              {education.sat}
                            </span>
                          </div>
                        )}

                        {education.act && (
                          <div className="flex items-start justify-between">
                            <span className="text-xs font-medium text-gray-600">
                              ACT Score:
                            </span>
                            <span className="text-xs text-gray-900 text-left">
                              {education.act}
                            </span>
                          </div>
                        )}

                        <div className="flex items-start justify-between">
                          <span className="text-xs font-medium text-gray-600">
                            Status:
                          </span>
                          <span className="text-xs text-gray-900 text-left">
                            {education.currently_studying
                              ? "Currently Studying"
                              : "Completed"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-gray-500">No education data</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Preferences Section */}
            <Card className="shadow-sm border h-fit">
              <CardContent className="p-4">
                {isLoadingPreferences ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-4 w-4 animate-spin text-gray-600 mr-2" />
                    <span className="text-xs text-gray-600">Loading...</span>
                  </div>
                ) : preferencesError ? (
                  <div className="text-center py-8">
                    <p className="text-xs text-red-500">
                      Error loading preferences
                    </p>
                  </div>
                ) : preferencesData &&
                  Object.keys(preferencesData).length > 0 ? (
                  <div className="h-64 overflow-y-auto">
                    <pre className="text-xs text-gray-900 whitespace-pre-wrap break-words">
                      {JSON.stringify(preferencesData, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-xs text-gray-500">No preferences data</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          <Card className="shadow-sm border">
            <CardHeader className="py-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-blue-600" />
                  College Recommendations
                  {allRecommendationsData?.total_recommendations && (
                    <Badge
                      variant="secondary"
                      className="bg-blue-50 text-blue-700 border-blue-200 text-xs"
                    >
                      {allRecommendationsData.total_recommendations}
                    </Badge>
                  )}
                </CardTitle>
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
                                {canDeleteRecommendation(
                                  recommendation.status
                                ) && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation(); // Prevent accordion toggle
                                      handleDeleteRecommendation(
                                        recommendation.recommendation_id
                                      );
                                    }}
                                    disabled={
                                      isDeletingRecommendation ===
                                      recommendation.recommendation_id
                                    }
                                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                    title="Delete recommendation"
                                  >
                                    {isDeletingRecommendation ===
                                    recommendation.recommendation_id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <X className="h-3 w-3" />
                                    )}
                                  </Button>
                                )}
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
        </div>
      </ScrollArea>
    </div>
  );
}
