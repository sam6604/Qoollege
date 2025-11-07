"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import toast from "react-hot-toast";
import {
  getComments,
  type CommentWithAuthor,
} from "@/app/(dashboard)/taskboard/actions/get-comments";
import { createComment } from "@/app/(dashboard)/taskboard/actions/create-comment";

interface TaskCommentsSectionProps {
  taskId: string;
  isOpen: boolean;
  isLinked: boolean;
}

export function TaskCommentsSection({
  taskId,
  isOpen,
  isLinked,
}: TaskCommentsSectionProps) {
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [newComment, setNewComment] = useState("");
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isPostingComment, setIsPostingComment] = useState(false);

  // Fetch comments when editing an existing task
  const fetchComments = useCallback(async () => {
    if (!taskId) return;

    setIsLoadingComments(true);
    try {
      const commentsData = await getComments(taskId);
      setComments(commentsData);
      console.log("Fetched comments:", commentsData);
    } catch (error) {
      console.error("Error fetching comments:", error);
      toast.error("Failed to load comments");
      setComments([]);
    } finally {
      setIsLoadingComments(false);
    }
  }, [taskId]);

  useEffect(() => {
    if (taskId && isOpen) {
      fetchComments();
    }
  }, [taskId, isOpen, fetchComments]);

  const handlePostComment = useCallback(async () => {
    if (!taskId || !newComment.trim()) return;

    setIsPostingComment(true);
    try {
      const result = await createComment({
        taskId: taskId,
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
  }, [taskId, newComment, fetchComments]);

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

  return (
    <>
      <Separator className="my-4" />
      <div className="space-y-4 px-2">
        <div className="flex items-center">
          <MessageSquare className="h-5 w-5 mr-2" />
          <h3 className="text-lg font-semibold">Comments</h3>
          <span className="text-sm text-muted-foreground ml-2">
            ({comments.length})
          </span>
        </div>

        {/* Comments List */}
        {isLoadingComments ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No comments yet. Be the first to comment!
          </div>
        ) : (
          <div className="h-60 mb-4 overflow-scroll">
            <div className="space-y-4 pr-4">
              {comments.map((comment) => (
                <div key={comment.id} className="flex space-x-3">
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarFallback className="text-sm">
                      {getUserInitials(
                        comment.author.firstName,
                        comment.author.lastName
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="bg-muted rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1 gap-2">
                        <span className="font-medium text-sm truncate">
                          {getDisplayName(
                            comment.author.firstName,
                            comment.author.lastName
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {formatDateTime(comment.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm break-words overflow-wrap-anywhere">
                        {comment.content}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* New Comment Input */}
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
    </>
  );
}
