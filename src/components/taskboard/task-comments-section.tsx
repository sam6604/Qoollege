"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import toast from "react-hot-toast";
import {
  getComments,
  type CommentWithAuthor,
} from "@/app/(dashboard)/taskboard/actions/get-comments";
import { createComment } from "@/app/(dashboard)/taskboard/actions/create-comment";
import type { User } from "@/types/task";

interface CommentWithStatus extends CommentWithAuthor {
  isPosting?: boolean;
}

interface TaskCommentsSectionProps {
  taskId: string;
  isOpen: boolean;
  canEdit?: boolean;
  currentUser?: User;
}

export function TaskCommentsSection({
  taskId,
  isOpen,
  canEdit = true,
  currentUser,
}: TaskCommentsSectionProps) {
  const [comments, setComments] = useState<CommentWithStatus[]>([]);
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
    } catch (error) {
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
    if (!taskId || !newComment.trim() || !currentUser) return;

    const commentContent = newComment.trim();
    const tempId = `temp-${Date.now()}`;
    const optimisticComment: CommentWithStatus = {
      id: tempId,
      taskId: taskId,
      authorId: currentUser.id,
      content: commentContent,
      createdAt: new Date().toISOString(),
      author: {
        id: currentUser.id,
        firstName: currentUser.firstName,
        lastName: currentUser.lastName ?? null,
        email: currentUser.email,
      },
      isPosting: true,
    };

    // Optimistic update - add comment immediately with posting status
    setComments((prev) => [...prev, optimisticComment]);
    setNewComment("");
    setIsPostingComment(true);

    try {
      const result = await createComment({
        taskId: taskId,
        content: commentContent,
      });

      if (result.success) {
        // Replace optimistic comment with real one from server and remove posting status
        setComments((prev) =>
          prev.map((c) =>
            c.id === tempId
              ? {
                  ...c,
                  id: result.comment?.id || tempId,
                  createdAt: result.comment?.createdAt || c.createdAt,
                  isPosting: false,
                }
              : c
          )
        );
      } else {
        // Rollback optimistic update on failure
        setComments((prev) => prev.filter((c) => c.id !== tempId));
        setNewComment(commentContent);
        toast.error(result.error || "Failed to post comment");
      }
    } catch (error) {
      // Rollback optimistic update on error
      setComments((prev) => prev.filter((c) => c.id !== tempId));
      setNewComment(commentContent);
      toast.error("Failed to post comment");
    } finally {
      setIsPostingComment(false);
    }
  }, [taskId, newComment, currentUser]);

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
      <div className="space-y-5 px-6 pb-4">
        <div className="flex items-center gap-2 pt-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Comments
          </h3>
          <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-full">
            {comments.length}
          </span>
        </div>

        {/* Comments List */}
        {isLoadingComments ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : comments.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground/70 text-sm">
            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>No comments yet. Be the first to comment!</p>
          </div>
        ) : (
          <div className="max-h-60 mb-4 overflow-scroll">
            <div className="space-y-3 pr-2">
              {comments.map((comment) => (
                <div key={comment.id} className="flex space-x-3 group">
                  <Avatar className="h-9 w-9 flex-shrink-0 ring-2 ring-background">
                    <AvatarFallback className="text-xs font-medium bg-primary/10 text-primary">
                      {getUserInitials(
                        comment.author.firstName,
                        comment.author.lastName
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="bg-muted/50 hover:bg-muted/70 transition-colors rounded-lg p-3.5 border border-border/50">
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <span className="font-semibold text-sm truncate">
                          {getDisplayName(
                            comment.author.firstName,
                            comment.author.lastName
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground/80 flex-shrink-0 flex items-center gap-1.5">
                          {comment.isPosting ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>Posting...</span>
                            </>
                          ) : (
                            formatDateTime(comment.createdAt)
                          )}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/90 break-words overflow-wrap-anywhere leading-relaxed">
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
        {canEdit && (
          <div className="space-y-3 pt-2">
            <div className="flex gap-3">
              {currentUser && (
                <Avatar className="h-9 w-9 flex-shrink-0 ring-2 ring-background">
                  <AvatarFallback className="text-xs font-medium bg-primary/10 text-primary">
                    {getUserInitials(
                      currentUser.firstName,
                      currentUser.lastName ?? null
                    )}
                  </AvatarFallback>
                </Avatar>
              )}
              <div className="flex-1">
                <Textarea
                  placeholder="Write a comment..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  rows={3}
                  className="resize-none border-none shadow-none bg-accent/50 focus-visible:bg-accent focus-visible:ring-0 placeholder:text-muted-foreground/50 text-sm leading-relaxed px-4 py-3 rounded-lg transition-colors"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (newComment.trim()) {
                        handlePostComment();
                      }
                    }
                  }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground/70">
                Press{" "}
                <kbd className="px-1.5 py-0.5 text-xs bg-muted rounded border">
                  Enter
                </kbd>{" "}
                to post •{" "}
                <kbd className="px-1.5 py-0.5 text-xs bg-muted rounded border">
                  Shift
                </kbd>{" "}
                +{" "}
                <kbd className="px-1.5 py-0.5 text-xs bg-muted rounded border">
                  Enter
                </kbd>{" "}
                for new line
              </span>
              <Button
                onClick={handlePostComment}
                disabled={!newComment.trim() || isPostingComment}
                size="sm"
                className="gap-2"
              >
                {isPostingComment ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Posting...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Post Comment
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
