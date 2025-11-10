

/**
 * @deprecated This component is deprecated and can be deleted in 2 weeks after commit if there is no reason to bring it back.
 * 
 * TaskDetailDialog component for displaying detailed information about a task in a modal dialog.
 * 
 * @component
 * @param {TaskDetailDialogProps} props - The component props
 * @param {SimpleTask | null} props.task - The task object to display details for
 * @param {boolean} props.isOpen - Whether the dialog is open
 * @param {() => void} props.onClose - Callback function to close the dialog
 * @param {string} props.currentUserId - The ID of the current user
 * @param {(taskId: string, newStatus: string) => void} [props.onTaskUpdate] - Optional callback when task status is updated
 * @param {boolean} [props.isLinked=false] - Whether the user is a linked user (affects available actions)
 * 
 * @features
 * - Display task details including title, description, status, type, and dates
 * - View and post comments on the task
 * - Mark tasks as completed (for non-linked users)
 * - Optimistic UI updates for better user experience
 * - Real-time comment loading and posting
 * 
 * @example
 * ```tsx
 * <TaskDetailDialog
 *   task={selectedTask}
 *   isOpen={isDialogOpen}
 *   onClose={() => setIsDialogOpen(false)}
 *   currentUserId="user123"
 *   onTaskUpdate={handleTaskUpdate}
 *   isLinked={false}
 * />
 * ```
 */
"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useOptimistic,
  useTransition,
} from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Clock,
  User,
  University,
  Tag,
  MessageSquare,
  Send,
  Loader2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import type { SimpleTask } from "./actions/get-tasks";
import { getComments, type CommentWithAuthor } from "./actions/get-comments";
import { createComment } from "./actions/create-comment";
import { updateTaskStatus } from "./actions/update-task-status";

interface TaskDetailDialogProps {
  task: SimpleTask | null;
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onTaskUpdate?: (taskId: string, newStatus: string) => void;
  isLinked?: boolean;
}

export function TaskDetailDialog({
  task,
  isOpen,
  onClose,
  currentUserId,
  onTaskUpdate,
  isLinked = false,
}: TaskDetailDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);

  // Optimistic task state
  const [optimisticTask, setOptimisticTask] = useOptimistic(
    task,
    (currentTask, newStatus: string) => {
      if (!currentTask) return currentTask;
      return {
        ...currentTask,
        status: newStatus,
        updated_at: new Date().toISOString(),
      };
    }
  );

  const fetchComments = useCallback(async () => {
    if (!task) return;

    setIsLoadingComments(true);
    try {
      const commentsData = await getComments(task.id);
      setComments(commentsData);
    } catch (error) {
      console.error("Error fetching comments:", error);
      toast.error("Failed to load comments");
      setComments([]);
    } finally {
      setIsLoadingComments(false);
    }
  }, [task]);

  // Fetch comments when task changes
  useEffect(() => {
    if (task && isOpen) {
      fetchComments();
    }
  }, [task, isOpen, fetchComments]);

  const handlePostComment = useCallback(async () => {
    if (!task || !newComment.trim()) return;

    setIsPostingComment(true);
    try {
      const result = await createComment({
        taskId: task.id,
        content: newComment.trim(),
      });

      if (result.success) {
        toast.success("Comment posted successfully");
        setNewComment("");
        await fetchComments(); // Refetch comments
      } else {
        toast.error(result.error || "Failed to post comment");
      }
    } catch (error) {
      console.error("Error posting comment:", error);
      toast.error("Failed to post comment");
    } finally {
      setIsPostingComment(false);
    }
  }, [task, newComment, fetchComments]);

  const handleMarkAsCompleted = useCallback(() => {
    if (!task) return;

    startTransition(async () => {
      // Start optimistic update within transition
      setOptimisticTask("completed");

      try {
        const result = await updateTaskStatus(task.id, "completed");

        if (result.success) {
          toast.success("Task marked as completed!");

          // Notify parent component about the update
          onTaskUpdate?.(task.id, "completed");

          // Refresh the data using Next.js router
          router.refresh();

          // Close dialog after a short delay to show the success state
          setTimeout(() => {
            onClose();
          }, 1000);
        } else {
          toast.error(result.error || "Failed to update task status");
          // Revert optimistic update on error
          setOptimisticTask(task.status);
        }
      } catch (error) {
        console.error("Error updating task status:", error);
        toast.error("Failed to update task status");
        // Revert optimistic update on error
        setOptimisticTask(task.status);
      }
    });
  }, [task, onTaskUpdate, onClose, router, setOptimisticTask, startTransition]);

  // Helper functions
  const getUserInitials = (
    firstName: string | null,
    lastName: string | null
  ) => {
    const first = firstName || "U";
    const last = lastName || "U";
    return `${first[0]}${last[0]}`.toUpperCase();
  };

  const getDisplayName = (
    firstName: string | null,
    lastName: string | null
  ) => {
    if (firstName && lastName) {
      return `${firstName} ${lastName}`;
    } else if (firstName) {
      return firstName;
    } else if (lastName) {
      return lastName;
    }
    return "Unknown User";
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

  // Get status color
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

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  // Early return if no task
  if (!task || !optimisticTask) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-xl font-bold">
                {optimisticTask.title}
              </DialogTitle>
              <Badge
                variant="outline"
                className={`text-sm font-medium ${getStatusColor(optimisticTask.status)}`}
              >
                {optimisticTask.status}
              </Badge>
            </div>
            {!isLinked && optimisticTask.status.toLowerCase() === "pending" && (
              <Button
                onClick={handleMarkAsCompleted}
                disabled={isPending}
                size="sm"
                className="flex items-center gap-2"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {isPending ? "Updating..." : "Mark as Completed"}
              </Button>
            )}
          </div>
          <DialogDescription className="text-base">
            {optimisticTask.description || "No description provided"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Task Details Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Task Details</h3>

            {/* Task Type */}
            <div className="flex items-center space-x-3">
              <Tag className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Task Type</p>
                <p className="text-sm text-muted-foreground">
                  {optimisticTask.task_type?.name || "No type specified"}
                  {optimisticTask.task_type?.category && (
                    <span className="ml-2 text-xs bg-gray-100 px-2 py-1 rounded">
                      {optimisticTask.task_type.category.name}
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* Assignment */}
            <div className="flex items-center space-x-3">
              <User className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Assigned to</p>
                <p className="text-sm text-muted-foreground">
                  You (Self-assigned)
                </p>
              </div>
            </div>

            {/* Dates */}
            <div className="flex items-center space-x-3">
              <Clock className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Created</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(optimisticTask.created_at)}
                </p>
              </div>
            </div>

            {/* University (if applicable) */}
            {optimisticTask.university_id && (
              <div className="flex items-center space-x-3">
                <University className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Related University</p>
                  <p className="text-sm text-muted-foreground">
                    University ID: {optimisticTask.university_id}
                  </p>
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Task Type Details */}
          {optimisticTask.task_type?.description && (
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">About This Task Type</h3>
              <p className="text-sm text-muted-foreground">
                {optimisticTask.task_type.description}
              </p>
            </div>
          )}

          {/* Comments Section */}
          <div className="space-y-4">
            <div className="flex items-center">
              <MessageSquare className="h-5 w-5 mr-2" />
              <h3 className="text-lg font-semibold">Comments</h3>
              <span className="text-sm text-muted-foreground ml-2">
                ({comments.length})
              </span>
            </div>

            {/* Comments List */}
            <ScrollArea className="max-h-60 mb-4">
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
                          {getUserInitials(
                            comment.author.firstName,
                            comment.author.lastName
                          )}
                        </AvatarFallback>
                      </Avatar>
                      <div className="grow">
                        <div className="bg-muted rounded-lg p-3">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium text-sm">
                              {getDisplayName(
                                comment.author.firstName,
                                comment.author.lastName
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {formatDateTime(comment.createdAt)}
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

            {/* New Comment Input - only show for non-linked users */}
            {!isLinked && (
              <div className="space-y-3">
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
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
