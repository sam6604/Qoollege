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
import { toast } from "react-hot-toast";
import { getStaffUsers } from "@/lib/actions/admin/universities";
import { assignQuestions, assignQuestionsByFilter, type QuestionFilters } from "@/lib/actions/admin/questions";
import { mapErrorToUserMessage } from "@/lib/utils/errorMapper";

interface StaffUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
}

interface AssignStaffDialogProps {
  open: boolean;
  onClose: () => void;
  selectedQuestions: string[];
  selectAll?: boolean;
  filters?: QuestionFilters;
  onAssignSuccess?: () => void;
}

export function AssignStaffDialog({
  open,
  onClose,
  selectedQuestions,
  selectAll = false,
  filters,
  onAssignSuccess,
}: AssignStaffDialogProps) {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // Fetch staff when the dialog opens
  useEffect(() => {
    if (open) {
      fetchStaff();
    }
  }, [open]);

  const fetchStaff = async () => {
    setIsLoading(true);
    try {
      const staffUsers = await getStaffUsers();
      setUsers(staffUsers);
    } catch (error) {
      console.error("Error fetching staff:", error);
      toast.error(mapErrorToUserMessage(error, "loadStaff"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedUserId) {
      toast.error("Please select a staff member to assign questions to");
      return;
    }

    setIsAssigning(true);
    try {
      let result;
      
      if (selectAll && filters) {
        // Assign all questions matching filters
        result = await assignQuestionsByFilter(filters, selectedUserId);
      } else {
        // Assign specific selected questions
        result = await assignQuestions(selectedQuestions, selectedUserId);
      }

      if (result.success) {
        const count = selectAll && 'count' in result ? result.count : selectedQuestions.length;
        toast.success(`${count} ${count === 1 ? 'question' : 'questions'} assigned successfully`);
        onAssignSuccess?.();
        onClose();
      } else {
        const errorMessage = result.error || "Failed to assign questions";
        toast.error(mapErrorToUserMessage(errorMessage, "assignQuestions", "Failed to assign questions"));
      }
    } catch (error) {
      console.error("Error assigning questions:", error);
      toast.error(mapErrorToUserMessage(error, "assignQuestions"));
    } finally {
      setIsAssigning(false);
    }
  };

  // Filter staff based on search query
  const filteredStaff = users.filter(
    (user) =>
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.firstName &&
        user.firstName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (user.lastName &&
        user.lastName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Assign Questions to Staff</DialogTitle>
          <DialogDescription>
            Select a staff member to assign {selectedQuestions.length} selected{" "}
            {selectedQuestions.length === 1 ? "question" : "questions"} to.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search staff..."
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
              {filteredStaff.length > 0 ? (
                filteredStaff.map((user) => (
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
                  No staff members found
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isAssigning}>
            Cancel
          </Button>
          <Button onClick={handleAssign} disabled={!selectedUserId || isAssigning}>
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

