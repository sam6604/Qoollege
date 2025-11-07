"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Clock,
  User,
  University,
  MessageSquare,
  Send,
  Loader2,
  Trash2,
  Edit,
} from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import { TaskSidebar } from "@/components/counselor/task-sidebar";

interface tUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name?: string | null;
  is_active: boolean;
}

interface TaskCategory {
  id: string;
  name: string;
  description: string;
  config: any;
}

interface TaskType {
  id: string;
  name: string;
  description: string;
  config: any;
  category: TaskCategory;
}

interface Task {
  id: string;
  title: string;
  description: string;
  type_id: string;
  status: string;
  assigned_to: string;
  assigned_by: string;
  university_id: string | null;
  created_at: string;
  updated_at: string;
  creator: tUser;
  assignee: tUser;
  task_type: TaskType;
  university: any;
}

interface Comment {
  id: string;
  content: string;
  task_id: string;
  author_id: string;
  created_at: string;
  updated_at: string;
  author: {
    first_name: string;
    last_name: string;
    email: string;
    id: string;
  };
}

interface TaskDetailDialogProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  backendToken: string;
  currentUserId: string;
}

export function TaskDetailDialog({
  task,
  isOpen,
  onClose,
  backendToken,
  currentUserId,
}: TaskDetailDialogProps) {
  console.log(task);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isTaskSidebarOpen, setIsTaskSidebarOpen] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!task) return;

    setIsLoadingComments(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/comments/task/${task.id}`,
        {},
        backendToken
      );

      if (response.ok) {
        const data = await response.json();
        setComments(Array.isArray(data) ? data : []);
      } else {
        setComments([]);
        toast.error("Failed to load comments");
      }
    } catch (error) {
      setComments([]);
      toast.error("Failed to load comments");
      return error;
    } finally {
      setIsLoadingComments(false);
    }
  }, [task, backendToken]);

  // Fetch comments when task changes
  useEffect(() => {
    if (task && isOpen) {
      fetchComments();
    }
  }, [task, isOpen, fetchComments]);

  const handlePostComment = async () => {
    if (!task || !newComment.trim()) return;

    setIsPostingComment(true);
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/comments/`,
        {
          method: "POST",
          body: JSON.stringify({
            content: newComment.trim(),
            task_id: task.id,
            author_id: currentUserId,
          }),
        },
        backendToken
      );

      if (response.ok) {
        toast.success("Comment posted successfully");
        setNewComment("");
        await fetchComments(); // Refetch comments
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to post comment");
      }
    } catch (error) {
      console.error("Error posting comment:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to post comment"
      );
    } finally {
      setIsPostingComment(false);
    }
  };

  // Helper functions
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "pending":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "in progress":
      case "in_progress":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "completed":
        return "bg-green-100 text-green-800 border-green-200";
      case "on hold":
      case "on_hold":
        return "bg-gray-100 text-gray-800 border-gray-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getUserInitials = (user: tUser) => {
    const firstName = user.first_name || "John";
    const lastName = user.last_name || "Doe";
    const displayName = `${firstName} ${lastName}`;

    return displayName
      .split(" ")
      .map((name) => name[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getDisplayName = (user: tUser) => {
    const firstName = user.first_name || "John";
    const lastName = user.last_name || "Doe";
    return `${firstName} ${lastName}`;
  };

  if (!task) return null;

  const handleCompleteClick = async () => {
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/tasks/${task.id}`,
        {
          method: "PUT",
          body: JSON.stringify({ status: "Completed" }),
        },
        backendToken
      );

      if (!response.ok) {
        toast.error("Failed to update task");
      }

      const updatedTask = await response.json();
      toast.success("Task marked as Completed");
      window.location.reload();
    } catch (error) {
      console.error("Error completing task:", error);
    }
  };

  const handleDelete = async (taskToDelete: string) => {
    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/tasks/${taskToDelete}`,
        {
          method: "DELETE",
        },
        backendToken
      );

      if (!response.ok) {
        toast.error("Failed to delete task");
        return;
      }

      toast.success("Task deleted successfully");
      onClose(); // Close the dialog
      window.location.reload(); // Refresh the page to update the task list
    } catch (error) {
      console.error("Error deleting task:", error);
      toast.error("Failed to delete task");
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <div className="flex items-center justify-between">
              {/* Left side: Title and Badge */}
              <div className="flex items-center gap-x-2">
                <DialogTitle className="text-xl">{task.title}</DialogTitle>
                <Badge
                  variant="outline"
                  className={getStatusColor(task.status)}
                >
                  {task.status}
                </Badge>
              </div>

              {/* Right side: Completed Button */}

              <div className="flex space-x-2 mr-5">
                <Button
                  onClick={() => setIsTaskSidebarOpen(true)}
                  size="sm"
                  variant="outline"
                >
                  <Edit className="h-4 w-4" /> Edit
                </Button>
                <Button
                  onClick={() => handleDelete(task.id)} // Replace with your delete handler
                  size="sm"
                  variant="destructive"
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              </div>
            </div>
            <DialogDescription className="text-left">
              {task.description}
            </DialogDescription>
          </DialogHeader>

          <div className="grow overflow-y-auto flex flex-col gap-6 pr-2">
            {/* Task Details */}
            <div className="space-y-4 mb-6">
              {/* Task Type and Category */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Task Type
                  </h4>
                  <p className="text-sm font-medium">{task.task_type.name}</p>
                </div>
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Category
                  </h4>
                  <p className="text-sm font-medium">
                    {task.task_type.category.name}
                  </p>
                </div>
              </div>

              {/* Users */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-2">
                    Assigned To
                  </h4>
                  <div className="flex items-center">
                    <Avatar className="h-8 w-8 mr-2">
                      <AvatarFallback className="text-sm">
                        {getUserInitials(task.assignee)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">
                        {getDisplayName(task.assignee)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {task.assignee.email}
                      </p>
                    </div>
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-2">
                    Created By
                  </h4>
                  <div className="flex items-center">
                    <Avatar className="h-8 w-8 mr-2">
                      <AvatarFallback className="text-sm">
                        {getUserInitials(task.creator)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">
                        {getDisplayName(task.creator)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {task.creator.email}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Created
                  </h4>
                  <div className="flex items-center text-sm">
                    <Clock className="h-4 w-4 mr-1 text-muted-foreground" />
                    {formatDateTime(task.created_at)}
                  </div>
                </div>
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    Updated
                  </h4>
                  <div className="flex items-center text-sm">
                    <Clock className="h-4 w-4 mr-1 text-muted-foreground" />
                    {formatDateTime(task.updated_at)}
                  </div>
                </div>
              </div>

              {/* University */}
              {task.university && (
                <div>
                  <h4 className="font-medium text-sm text-muted-foreground mb-1">
                    University
                  </h4>
                  <div className="flex items-center text-sm">
                    <University className="h-4 w-4 mr-1 text-muted-foreground" />
                    {task.university.name || "University"}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Comments Section */}
            <div className="grow flex flex-col mt-6">
              <div className="flex items-center mb-4">
                <MessageSquare className="h-5 w-5 mr-2" />
                <h3 className="font-semibold">Comments</h3>
                <span className="text-sm text-muted-foreground ml-2">
                  ({comments.length})
                </span>
              </div>

              {/* Comments List */}
              <ScrollArea className="grow mb-4 max-h-60">
                {isLoadingComments ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No comments yet. Be the first to comment!
                  </div>
                ) : (
                  <div className="space-y-4">
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex space-x-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-sm">
                            {comment.author.first_name[0] +
                              comment.author.last_name[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="grow">
                          <div className="bg-muted rounded-lg p-3">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-medium text-sm">
                                {/* {getDisplayName(comment.author)} */}

                                {comment.author.first_name +
                                  " " +
                                  comment.author.last_name}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDateTime(comment.created_at)}
                              </span>
                            </div>
                            <p className="text-sm">{comment.content}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              {/* New Comment Input */}
              <div className="space-y-3 px-2">
                <Textarea
                  placeholder="Add a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
                <div className="flex justify-end">
                  <Button
                    onClick={handlePostComment}
                    disabled={!newComment.trim() || isPostingComment}
                    size="sm"
                  >
                    {isPostingComment ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    Post Comment
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Completion</DialogTitle>
            <DialogDescription>
              Are you sure you want to mark this task as completed?
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button
              variant="outline"
              onClick={() => setShowConfirmDialog(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCompleteClick}>Yes</Button>
          </div>
        </DialogContent>
      </Dialog>
      <TaskSidebar
        isOpen={isTaskSidebarOpen}
        onClose={() => setIsTaskSidebarOpen(false)}
        backendToken={backendToken}
        onSuccess={() => {
          setIsTaskSidebarOpen(false);
          window.location.reload();
        }}
        currentUser={currentUserId}
        universityId={task?.university_id || null}
        editTask={task}
        isEditMode={true}
      />
    </>
  );
}
