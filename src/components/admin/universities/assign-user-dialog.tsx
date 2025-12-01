"use client";

import { useState, useEffect, useTransition } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, Check } from "lucide-react";
import { toast } from "react-hot-toast";
import {
  getStaffUsers,
  assignUniversities,
  assignUniversitiesByFilter,
} from "@/lib/actions/admin/universities";

interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

interface UniversityFilters {
  universityName?: string;
  status?: string;
  assignedTo?: string;
  state?: string;
  hasPrograms?: boolean;
  hasAthletics?: boolean;
  universityGroup?: string;
  internalTags?: string;
}

interface AssignUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUniversities: string[];
  selectAll?: boolean;
  filters?: UniversityFilters;
  selectedCount?: number;
  onAssignSuccess: () => void;
}

export function AssignUserDialog({
  isOpen,
  onClose,
  selectedUniversities,
  selectAll = false,
  filters,
  selectedCount,
  onAssignSuccess,
}: AssignUserDialogProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Fetch users when the dialog opens
  useEffect(() => {
    if (isOpen) {
      fetchUsers();
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const staffUsers = await getStaffUsers();
      setUsers(staffUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Failed to load users. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast.error("Please select a user to assign colleges to");
      return;
    }

    startTransition(async () => {
      try {
        let result;

        if (selectAll && filters) {
          // Assign all universities matching filters
          result = await assignUniversitiesByFilter(filters, selectedUserId);
        } else {
          // Assign specific selected universities
          await assignUniversities(selectedUniversities, selectedUserId);
          result = { success: true };
        }

        if (result.success) {
          const count =
            selectAll && "count" in result
              ? result.count
              : selectedUniversities.length;
          toast.success(
            `${count} ${count === 1 ? "college" : "colleges"} assigned successfully`
          );
          onAssignSuccess();
          onClose();
        } else {
          const errorMessage = result.error || "Failed to assign colleges";
          toast.error(errorMessage);
        }
      } catch (error) {
        console.error("Error assigning colleges:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to assign colleges. Please try again."
        );
      }
    });
  };

  // Filter users based on search query
  const filteredUsers = users.filter(
    (user) =>
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.firstName &&
        user.firstName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (user.lastName &&
        user.lastName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Colleges to User</DialogTitle>
          <DialogDescription>
            Select a user to assign{" "}
            {selectedCount ?? selectedUniversities.length} selected{" "}
            {(selectedCount ?? selectedUniversities.length) === 1
              ? "college"
              : "colleges"}{" "}
            to.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="max-h-[300px] overflow-y-auto border rounded-md">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className={`flex items-center justify-between p-3 hover:bg-muted cursor-pointer ${
                      selectedUserId === user.id ? "bg-primary/10" : ""
                    }`}
                    onClick={() => setSelectedUserId(user.id)}
                  >
                    <div>
                      <p className="font-medium">
                        {user.firstName || user.lastName
                          ? `${user.firstName || ""} ${
                              user.lastName || ""
                            }`.trim()
                          : "Unnamed User"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                    {selectedUserId === user.id && (
                      <Check className="h-5 w-5 text-primary" />
                    )}
                  </div>
                ))
              ) : (
                <div className="p-4 text-center text-muted-foreground">
                  No users found
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedUserId || isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Assigning...
              </>
            ) : (
              "Assign"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
