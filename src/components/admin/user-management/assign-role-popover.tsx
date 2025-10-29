"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { updateUserRoles } from "@/lib/actions/admin/user-roles";
import toast from "react-hot-toast";
import { UserForAdmin } from "@/types/user";

interface AssignRolePopoverProps {
  userName: string;
  userId: string;
  currentRoles: string[];
  onRoleUpdate: (rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: UserForAdmin) => void;
}

// Available roles for assignment (excluding SUPERUSER which should be managed separately)
const AVAILABLE_ROLES = ["STAFF", "COUNSELOR", "STUDENT"]; // PARENT temporarily disabled

// Role descriptions for better UX
const ROLE_DESCRIPTIONS = {
  SUPERUSER: "Full system access and user management",
  STAFF: "Staff access to admin features",
  COUNSELOR: "Counselor access to student management",
  STUDENT: "Student access to learning features",
  // PARENT: "Parent access to student progress" // Temporarily disabled
} as const;

export function AssignRolePopover({
  userName,
  userId,
  currentRoles,
  onRoleUpdate,
}: AssignRolePopoverProps) {
  const [open, setOpen] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>(currentRoles);
  const [isLoading, setIsLoading] = useState(false);

  const handleRoleToggle = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role)
        ? prev.filter((r) => r !== role)
        : [...prev, role]
    );
  };

  const handleRoleRemove = (role: string) => {
    setSelectedRoles((prev) => prev.filter((r) => r !== role));
  };

  const updateRoles = async () => {
    if (selectedRoles.length === 0) {
      toast.error("Please select at least one role");
      return;
    }

    // Validate that we're not removing all roles
    if (selectedRoles.length === 0) {
      toast.error("At least one role must be assigned");
      return;
    }

    setIsLoading(true);

    // Get roles to add and remove
    const rolesToAdd = selectedRoles.filter(role => !currentRoles.includes(role));
    const rolesToRemove = currentRoles.filter(role => !selectedRoles.includes(role));

    // Only proceed if there are actual changes
    if (rolesToAdd.length === 0 && rolesToRemove.length === 0) {
      toast("No changes to save", { icon: "ℹ️" });
      setIsLoading(false);
      return;
    }

    // Store original state for potential rollback
    const originalRoles = [...currentRoles];

    // Optimistic update - call the callback immediately for UI feedback
    onRoleUpdate(rolesToAdd, rolesToRemove, false);

    try {
      // Use server action for role updates
      const result = await updateUserRoles(userId, rolesToAdd, rolesToRemove);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to update roles");
      }
      toast.success(`Roles updated successfully for ${userName}`);
      setOpen(false);
      
      // Build updated user object with new roles
      const updatedUser: UserForAdmin | undefined = result?.data?.updatedRoles
        ? {
            ...currentRoles.reduce((acc, role, index) => {
              // Create a minimal user object from current context
              // The parent component will merge this with full user data
              return acc;
            }, {} as UserForAdmin),
            roles: result.data.updatedRoles.map(r => r.toUpperCase()),
          }
        : undefined;
      
      // Call success callback with updated roles from server
      onRoleUpdate(rolesToAdd, rolesToRemove, true, updatedUser);
    } catch (error: any) {
      console.error("Error updating roles:", error);
      
      // Show specific error messages for common issues
      let errorMessage = "Failed to update roles";
      if (error.message?.includes("last SUPERUSER")) {
        errorMessage = "Cannot remove the last superuser role";
      } else if (error.message?.includes("Invalid role")) {
        errorMessage = error.message;
      } else if (error.message?.includes("Unauthorized")) {
        errorMessage = "You don't have permission to update roles";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error(errorMessage);
      
      // Revert optimistic update on error by restoring original state
      setSelectedRoles(originalRoles);
      onRoleUpdate(rolesToRemove, rolesToAdd, false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      // Reset to current roles when closing
      setSelectedRoles(currentRoles);
    }
    setOpen(isOpen);
  };

  // Reset selected roles when currentRoles prop changes
  React.useEffect(() => {
    setSelectedRoles(currentRoles);
  }, [currentRoles]);

  return (
    <>
      <Button 
        variant="default"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Update Roles
      </Button>
      
      
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Update Roles for {userName}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Select roles to assign or unassign for this user
            </p>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Available Roles Selection */}
            <div className="space-y-3">
              <label className="text-sm font-medium">Select roles to assign</label>
              <Select onValueChange={handleRoleToggle}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a role to add" />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_ROLES.map((role) => (
                        <SelectItem 
                          key={role} 
                          value={role}
                          disabled={selectedRoles.includes(role)}
                          className="flex-col items-start py-2"
                        >
                        <span className="font-medium">{role}</span>
                        <span className="text-xs text-muted-foreground">
                          {ROLE_DESCRIPTIONS[role as keyof typeof ROLE_DESCRIPTIONS]}
                        </span>
                      </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Selected Roles Display */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Selected Roles</label>
              <div className="flex flex-wrap gap-2 min-h-[40px] p-2 border rounded-md">
                {selectedRoles.map((role) => (
                  <Badge
                    key={role}
                    variant={role === "SUPERUSER" ? "destructive" : "default"}
                    className="flex items-center gap-1"
                  >
                    {role}
                    {/* SUPERUSER role cannot be removed through this interface */}
                    {role !== "SUPERUSER" && (
                      <X
                        className="h-3 w-3 cursor-pointer hover:text-destructive"
                        onClick={() => handleRoleRemove(role)}
                      />
                    )}
                  </Badge>
                ))}
                {selectedRoles.length === 0 && (
                  <span className="text-sm text-muted-foreground">
                    No roles selected
                  </span>
                )}
              </div>
              {selectedRoles.includes("SUPERUSER") && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  ⚠️ SUPERUSER role provides full system access and cannot be modified here
                </p>
              )}
            </div>

          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={updateRoles}
              disabled={isLoading || selectedRoles.length === 0}
            >
              {isLoading ? "Updating..." : "Update Roles"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}








