"use client";

import { Badge } from "@/components/ui/badge";
import { useCallback, useEffect, useState } from "react";
import { UserForAdmin } from "@/types/user";

interface RoleAssignmentProps {
  userDetails: UserForAdmin;
  currentUserRoles?: string[];
  onRoleUpdate?: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: UserForAdmin) => void;
}

export default function RoleAssignment({ 
  userDetails, 
  currentUserRoles, 
  onRoleUpdate 
}: RoleAssignmentProps) {
  // Optimistic state for user details and roles
  const [optimisticUserDetails, setOptimisticUserDetails] = useState(userDetails);
  
  // Sync optimistic state with actual userDetails when it changes
  useEffect(() => {
    setOptimisticUserDetails(userDetails);
  }, [userDetails]);
  
  // Handle optimistic role updates
  const handleOptimisticRoleUpdate = useCallback((rolesToAdd: string[], rolesToRemove: string[]) => {
    setOptimisticUserDetails((prev: UserForAdmin) => {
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

  // Check if current user is superuser
  const isSuperuser = currentUserRoles?.includes("SUPERUSER");

  if (!isSuperuser) {
    return null;
  }

  return (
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
  );
}
