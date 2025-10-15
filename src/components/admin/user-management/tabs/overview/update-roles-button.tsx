"use client";

import { AssignRolePopover } from "../../assign-role-popover";
import { useCallback, useEffect, useState } from "react";

interface UpdateRolesButtonProps {
  userDetails: any;
  currentUserRoles?: string[];
  onRoleUpdate?: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: any) => void;
}

export default function UpdateRolesButton({ 
  userDetails, 
  currentUserRoles, 
  onRoleUpdate 
}: UpdateRolesButtonProps) {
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

  // Check if current user is superuser
  const isSuperuser = currentUserRoles?.includes("SUPERUSER");

  if (!isSuperuser) {
    return null;
  }

  return (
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
  );
}
