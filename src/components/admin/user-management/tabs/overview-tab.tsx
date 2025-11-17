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


export default function OverviewTab({
  userDetails,
  onUserDeleted,
  currentUserRoles,
  onRoleUpdate,
  isActive = true,
}: {
  userDetails: UserForAdmin;
  onUserDeleted?: () => void;
  currentUserRoles?: string[];
  onRoleUpdate?: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: UserForAdmin) => void;
  isActive?: boolean;
}) {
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

