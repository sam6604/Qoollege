"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useState } from "react";
import toast from "react-hot-toast";
import { deleteUser } from "@/lib/actions/admin/recommendations";
import { UserForAdmin } from "@/types/user";

interface DeleteUserButtonProps {
  userDetails: UserForAdmin;
  onUserDeleted?: () => void;
}

export default function DeleteUserButton({ 
  userDetails, 
  onUserDeleted 
}: DeleteUserButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteUser = async () => {
    if (!userDetails?.id) return;

    setIsDeleting(true);
    try {
      console.log("Deleting user:", userDetails.id);
      const result = await deleteUser(userDetails.id);
      
      if (result?.error) {
        throw new Error(result.error.message || "Failed to delete user");
        // console.log("Failed to delete user:", result.error.message);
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

  return (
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
  );
}
