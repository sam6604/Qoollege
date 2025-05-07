"use client";

import { useState, useEffect } from "react";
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
import { fetchWithAuth } from "@/lib/api";
import { toast } from "react-hot-toast";

interface User {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
}

interface AssignUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUniversities: string[];
  onAssignSuccess: () => void;
}

export function AssignUserDialog({
  isOpen,
  onClose,
  selectedUniversities,
  onAssignSuccess,
}: AssignUserDialogProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  // Fetch users when the dialog opens
  useEffect(() => {
    if (isOpen) {
      fetchUsers();
    }
  }, [isOpen]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=STAFF&skip=0&limit=100`,
        {
          method: "GET",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to fetch users");
      }

      const result = await response.json();
      setUsers(result.data || []);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast.error("Failed to load users. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast.error("Please select a user to assign universities to");
      return;
    }

    setIsAssigning(true);
    try {
      console.log("Selected universities to assign:", selectedUniversities); // Debug log

      // Use the raw fetch function to avoid double-stringifying
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/assign?user_id=${selectedUserId}`,
        {
          method: "POST",
          body: JSON.stringify(selectedUniversities),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error assigning universities:", errorText);
        throw new Error("Failed to assign universities");
      }

      const result = await response.json();
      toast.success(result.message || "Universities assigned successfully");
      onAssignSuccess();
      onClose();
    } catch (error) {
      console.error("Error assigning universities:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to assign universities. Please try again."
      );
    } finally {
      setIsAssigning(false);
    }
  };

  // Filter users based on search query
  const filteredUsers = users.filter(
    (user) =>
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.first_name &&
        user.first_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (user.last_name &&
        user.last_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Universities to User</DialogTitle>
          <DialogDescription>
            Select a user to assign {selectedUniversities.length} selected{" "}
            {selectedUniversities.length === 1 ? "university" : "universities"}{" "}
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
                        {user.first_name || user.last_name
                          ? `${user.first_name || ""} ${
                              user.last_name || ""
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
          <Button variant="outline" onClick={onClose} disabled={isAssigning}>
            Cancel
          </Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedUserId || isAssigning}
          >
            {isAssigning ? (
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
