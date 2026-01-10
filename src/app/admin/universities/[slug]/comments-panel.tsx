"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UniversityFilterResult } from "@/types/university";
import { submitComment, getStaffUsers } from "@/lib/actions/admin/universities";
import { MAX_COMMENT_LENGTH } from "@/lib/constants/comments";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { authClient } from "@/lib/auth-client";
import {
  Mention,
  MentionTextarea,
  type MentionUser,
} from "@/components/ui/mention-textarea";
import { markNotificationAsRead } from "@/lib/services/notification-service";
import { useSearchParams } from "next/navigation";

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);

interface Comment {
  id: string;
  content: string;
  author: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: Date;
  isPending?: boolean;
  mentions?: Array<{
    id: string;
    mentionedUserId: string;
    mentionText: string;
    startIndex: number | null;
    endIndex: number | null;
    user: {
      id: string;
      firstName: string | null;
      lastName: string | null;
      email: string;
    } | null;
  }>;
}

interface CommentsPanelProps {
  university: UniversityFilterResult;
  comments?: Comment[];
  onAddComment?: (content: string) => Promise<void>;
}

export function CommentsPanel({
  university,
  comments = [],
}: CommentsPanelProps) {
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    firstName: string;
    lastName: string;
  } | null>(null);
  const searchParams = useSearchParams();

  const [optimisticComments, setOptimisticComments] =
    useState<Comment[]>(comments);

  const [newComment, setNewComment] = useState("");
  const [isOpen, setIsOpen] = useState(
    searchParams.get("notification-redirect") ? true : false
  );
  const [staffUsers, setStaffUsers] = useState<MentionUser[]>([]);
  const [mentions, setMentions] = useState<Mention[]>([]);

  // Helper function to render comment content with highlighted mentions
  const renderCommentContent = (comment: Comment) => {
    if (!comment.mentions || comment.mentions.length === 0) {
      return comment.content;
    }

    const parts: Array<{ text: string; isMention: boolean; user?: any }> = [];
    let lastIndex = 0;

    // Sort mentions by start position
    const sortedMentions = [...comment.mentions]
      .filter((m) => m.startIndex !== null && m.endIndex !== null)
      .sort((a, b) => (a.startIndex || 0) - (b.startIndex || 0));

    sortedMentions.forEach((mention) => {
      const start = mention.startIndex || 0;
      const end = mention.endIndex || 0;

      // Add text before mention
      if (start > lastIndex) {
        parts.push({
          text: comment.content.substring(lastIndex, start),
          isMention: false,
        });
      }

      // Add mention
      parts.push({
        text: comment.content.substring(start, end),
        isMention: true,
        user: mention.user,
      });

      lastIndex = end;
    });

    // Add remaining text
    if (lastIndex < comment.content.length) {
      parts.push({
        text: comment.content.substring(lastIndex),
        isMention: false,
      });
    }

    return (
      <>
        {parts.map((part, index) =>
          part.isMention ? (
            <span
              key={index}
              className="bg-blue-500/20 text-blue-600 dark:text-blue-400 font-semibold rounded-sm px-0.5"
              title={part.user?.email || ""}
            >
              {part.text}
            </span>
          ) : (
            <span key={index}>{part.text}</span>
          )
        )}
      </>
    );
  };

  // Fetch current user session
  useEffect(() => {
    authClient.getSession().then((session) => {
      if (session?.data?.user) {
        const user = session.data.user as any; // Type assertion for custom fields
        setCurrentUser({
          id: user.id,
          firstName: user.firstName || "",
          lastName: user.lastName || "",
        });
      }
    });
  }, []);

  // Fetch staff users for mentions
  useEffect(() => {
    getStaffUsers().then((users) => setStaffUsers(users));
  }, []);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!newComment.trim()) return;

    // Clear any previous errors
    setErrorMessage(null);

    // Client-side validation
    if (newComment.length > MAX_COMMENT_LENGTH) {
      setErrorMessage(
        `Comment exceeds maximum length of ${MAX_COMMENT_LENGTH} characters`
      );
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticComment = {
      id: tempId,
      content: newComment.trim(),
      author: {
        id: currentUser?.id || "temp-user",
        firstName: currentUser?.firstName || "",
        lastName: currentUser?.lastName || "",
      },
      createdAt: new Date(),
      isPending: true,
      mentions: mentions.map((m) => ({
        id: `temp-mention-${m.id}`,
        mentionedUserId: m.id,
        mentionText: m.name,
        startIndex: m.start,
        endIndex: m.end,
        user: {
          id: m.id,
          firstName: staffUsers.find((u) => u.id === m.id)?.firstName || null,
          lastName: staffUsers.find((u) => u.id === m.id)?.lastName || null,
          email: m.email,
        },
      })),
    };

    setOptimisticComments((prev) => [...prev, optimisticComment]);
    const commentText = newComment;
    const commentMentions = mentions;
    setNewComment("");
    setMentions([]);

    try {
      const response = await submitComment(
        university.id,
        commentText.trim(),
        commentMentions.map((m) => ({
          userId: m.id,
          mentionText: m.name,
          startIndex: m.start,
          endIndex: m.end,
        }))
      );

      setOptimisticComments((prev) =>
        prev.map((c) => (c.id === tempId ? { ...c, isPending: false } : c))
      );
      return response;
    } catch (error) {
      console.error("Error adding comment:", error);

      // Set user-friendly error message
      const errorMsg =
        error instanceof Error
          ? error.message
          : "Failed to submit comment. Please try again.";
      setErrorMessage(errorMsg);

      // Remove the failed comment
      setOptimisticComments((prev) => prev.filter((c) => c.id !== tempId));

      // Restore the comment text and mentions so user doesn't lose their work
      setNewComment(commentText);
      setMentions(commentMentions);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <MessageSquare className="h-4 w-4" />
          Comments
          {comments?.length > 0 && (
            <Badge variant="secondary" className="ml-1 px-1.5 py-0">
              {comments?.length}
            </Badge>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full sm:max-w-xl flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b">
          <SheetTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Comments
          </SheetTitle>
          <SheetDescription className="text-left">
            Notes and discussions about {university.name}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 flex flex-col min-h-0">
          {/* Comments List */}
          <ScrollArea className="flex-1 px-6">
            {optimisticComments.length > 0 ? (
              <div className="space-y-6 py-4">
                {optimisticComments.map((comment) => (
                  <div
                    key={comment.id}
                    className={`flex gap-3 ${comment.isPending ? "opacity-60 animate-pulse" : ""}`}
                  >
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="text-xs">
                        {comment?.author?.firstName?.charAt(0)}
                        {comment?.author?.lastName?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">
                          {comment.author.firstName} {comment.author.lastName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {comment.isPending
                            ? "Posting..."
                            : dayjs.utc(comment.createdAt).local().fromNow()}
                        </span>
                      </div>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                        {renderCommentContent(comment)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="rounded-full bg-muted p-3 mb-4">
                  <MessageSquare className="h-6 w-6 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium">No comments yet</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Start the conversation by adding a comment below
                </p>
              </div>
            )}
          </ScrollArea>

          {/* Add Comment Form */}
          <div className="border-t px-6 py-4 bg-muted/30">
            <div className="space-y-3">
              {errorMessage && (
                <div className="bg-destructive/10 text-destructive text-sm p-3 rounded-md border border-destructive/20">
                  {errorMessage}
                </div>
              )}
              <MentionTextarea
                mentions={mentions}
                setMentions={setMentions}
                value={newComment}
                onChange={setNewComment}
                onSubmit={handleSubmit}
                placeholder="Write a comment... (Enter to submit, Shift + Enter for new line, @ to mention)"
                users={staffUsers}
                className="min-h-[100px]"
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Press{" "}
                    <kbd className="px-1.5 py-0.5 rounded bg-muted border text-xs">
                      Enter
                    </kbd>{" "}
                    to submit,{" "}
                    <kbd className="px-1.5 py-0.5 rounded bg-muted border text-xs">
                      Shift
                    </kbd>{" "}
                    +{" "}
                    <kbd className="px-1.5 py-0.5 rounded bg-muted border text-xs">
                      Enter
                    </kbd>{" "}
                    for new line
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {newComment.length} / {MAX_COMMENT_LENGTH} characters
                  </p>
                </div>
                <div className="flex justify-end">
                  <Button
                    onClick={handleSubmit}
                    disabled={!newComment.trim()}
                    size="sm"
                    className="gap-2"
                  >
                    <Send className="h-4 w-4" />
                    Post Comment
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
