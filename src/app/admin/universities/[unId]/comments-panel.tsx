"use client";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UniversityFilterResult } from "@/types/university";
import { submitComment } from "@/lib/actions/admin/universities";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { authClient } from "@/lib/auth-client";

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
  const [optimisticComments, setOptimisticComments] =
    useState<Comment[]>(comments);
  const [newComment, setNewComment] = useState("");
  const [isOpen, setIsOpen] = useState(false);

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

  const handleSubmit = async () => {
    if (!newComment.trim()) return;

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
    };

    setOptimisticComments((prev) => [...prev, optimisticComment]);
    setNewComment("");

    try {
      const response = await submitComment(
        university.id,
        optimisticComment.content
      );

      setOptimisticComments((prev) =>
        prev.map((c) => (c.id === tempId ? { ...c, isPending: false } : c))
      );
      return response;
    } catch (error) {
      console.error("Error adding comment:", error);
      // Remove the failed comment
      setOptimisticComments((prev) => prev.filter((c) => c.id !== tempId));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      handleSubmit();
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
                        {comment.content}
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
              <Textarea
                placeholder="Write a comment... (Enter to submit, Shift + Enter for new line)"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={handleKeyDown}
                className="min-h-[100px] resize-none bg-background"
              />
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
      </SheetContent>
    </Sheet>
  );
}
