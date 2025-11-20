"use client";

import { GraduationCap } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import PersonalInfo from "./overview/personal-info";
import RoleAssignment from "./overview/role-assignment";
import UpdateRolesButton from "./overview/update-roles-button";
import DeleteUserButton from "./overview/delete-user-button";
import EducationData from "./overview/education-data";
import PreferenceSection from "./overview/preference-section";
import RecommendationsSection from "./overview/recommendations-section";
import { UserForAdmin } from "@/types/user";
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";


export default function OverviewTab({
  userDetails,
  onUserDeleted,
  currentUserRoles,
  onRoleUpdate,
  isActive = true,
  onDataLoaded,
}: {
  userDetails: UserForAdmin;
  onUserDeleted?: () => void;
  currentUserRoles?: string[];
  onRoleUpdate?: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: UserForAdmin) => void;
  isActive?: boolean;
  onDataLoaded?: () => void;
}) {
  // Check if current user is superuser
  const isSuperuser = currentUserRoles?.includes("SUPERUSER");
  const queryClient = useQueryClient();
  const hasNotifiedRef = useRef(false);

  // Track data loading state by checking query status from React Query cache
  useEffect(() => {
    if (!userDetails?.id || !isActive || !onDataLoaded || hasNotifiedRef.current) return;
    
    let checkCount = 0;
    const maxChecks = 200; // Maximum 20 seconds (200 * 100ms)
    
    // Check the status of both queries in the cache
    const checkQueriesStatus = () => {
      checkCount++;
      const preferencesQuery = queryClient.getQueryState(["preferencesData", userDetails.id]);
      const recommendationsQuery = queryClient.getQueryState(["allRecommendationsData", userDetails.id]);
      
      // Both queries have completed (either success or error, but not loading)
      const preferencesDone = preferencesQuery && (preferencesQuery.status === "success" || preferencesQuery.status === "error");
      const recommendationsDone = recommendationsQuery && (recommendationsQuery.status === "success" || recommendationsQuery.status === "error");
      
      if (preferencesDone && recommendationsDone) {
        hasNotifiedRef.current = true;
        onDataLoaded();
        return true;
      }
      
      // If we've checked too many times, notify anyway to prevent infinite waiting
      if (checkCount >= maxChecks) {
        hasNotifiedRef.current = true;
        onDataLoaded();
        return true;
      }
      
      return false;
    };

    // Check immediately in case queries are already done
    if (checkQueriesStatus()) {
      return;
    }

    // Set up interval to check query status periodically
    const interval = setInterval(() => {
      if (checkQueriesStatus()) {
        clearInterval(interval);
      }
    }, 100); // Check every 100ms

    // Cleanup interval on unmount or when dependencies change
    return () => {
      clearInterval(interval);
    };
  }, [userDetails?.id, isActive, onDataLoaded, queryClient]);

  // Reset notification flag when user changes
  useEffect(() => {
    hasNotifiedRef.current = false;
  }, [userDetails?.id]);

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
          {/* Role badges - Only visible to superusers */}
          {isSuperuser && (
            
            <div className="flex items-center justify-between gap-2 w-full flex-wrap md:flex-nowrap">
              <RoleAssignment
                userDetails={userDetails}
                currentUserRoles={currentUserRoles}
                onRoleUpdate={onRoleUpdate}
              />
              <div className="flex items-center gap-2">
                <UpdateRolesButton
                  userDetails={userDetails}
                  currentUserRoles={currentUserRoles}
                  onRoleUpdate={onRoleUpdate}
                />
                <DeleteUserButton
                  userDetails={userDetails}
                  onUserDeleted={onUserDeleted}
                />
              </div>
            </div>
          )}

          {/* First Row: 3 Columns Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* User Details Section */}
            <PersonalInfo userDetails={userDetails} />

            {/* Education Section */}
            <EducationData userId={userDetails.id} isActive={isActive} />

            {/* Preferences Section */}
            <PreferenceSection userId={userDetails.id} isActive={isActive} />
          </div>

          {/* Recommendations Section */}
          <RecommendationsSection userId={userDetails.id} isActive={isActive} />
        </div>
      </ScrollArea>
    </div>
  );
}