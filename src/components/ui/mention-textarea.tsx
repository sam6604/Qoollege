"use client";

import {
  useState,
  useRef,
  forwardRef,
  useImperativeHandle,
  Dispatch,
  SetStateAction,
} from "react";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export interface MentionUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
}

export interface Mention {
  id: string;
  name: string;
  email: string;
  start: number;
  end: number;
}

interface MentionTextareaProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  className?: string;
  users: MentionUser[];
  disabled?: boolean;
  mentions: Mention[];
  setMentions: Dispatch<SetStateAction<Mention[]>>;
  onMentionsChange?: (mentions: Mention[]) => void;
}

export interface MentionTextareaRef {
  focus: () => void;
}

export const MentionTextarea = forwardRef<
  MentionTextareaRef,
  MentionTextareaProps
>(
  (
    {
      value,
      onChange,
      onSubmit,
      placeholder = "Write a comment...",
      className,
      users,
      disabled = false,
      mentions,
      setMentions,
      onMentionsChange,
    },
    ref
  ) => {
    const [showMentions, setShowMentions] = useState(false);
    const [mentionSearch, setMentionSearch] = useState("");
    const [cursorPosition, setCursorPosition] = useState(0);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const highlightRef = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
      focus: () => textareaRef.current?.focus(),
    }));

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      const cursorPos = e.target.selectionStart;

      // Update mentions positions based on text changes
      const updatedMentions = mentions.filter((mention) => {
        // Check if mention still exists in the text
        const mentionText = newValue.substring(mention.start, mention.end);
        return mentionText === mention.name;
      });
      setMentions(updatedMentions);
      onMentionsChange?.(updatedMentions);

      onChange(newValue);
      setCursorPosition(cursorPos);

      // Check if we're typing after an @
      const textBeforeCursor = newValue.substring(0, cursorPos);
      const lastAtIndex = textBeforeCursor.lastIndexOf("@");

      if (lastAtIndex !== -1) {
        const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);
        // Check if there's no space after @, meaning we're still in mention mode
        if (!textAfterAt.includes(" ") && !textAfterAt.includes("\n")) {
          setMentionSearch(textAfterAt);
          setShowMentions(true);
          return;
        }
      }

      setShowMentions(false);
      setMentionSearch("");

      // Sync scroll between textarea and highlight layer
      if (highlightRef.current && textareaRef.current) {
        highlightRef.current.scrollTop = textareaRef.current.scrollTop;
      }
    };

    const handleMentionSelect = (user: MentionUser) => {
      const textBeforeCursor = value.substring(0, cursorPosition);
      const textAfterCursor = value.substring(cursorPosition);
      const lastAtIndex = textBeforeCursor.lastIndexOf("@");

      if (lastAtIndex !== -1) {
        const beforeAt = value.substring(0, lastAtIndex);
        const mentionText = `@${user.firstName} ${user.lastName}`;
        const newText = beforeAt + mentionText + " " + textAfterCursor;

        // Track this mention
        const mentionStart = lastAtIndex;
        const mentionEnd = lastAtIndex + mentionText.length;

        const newMentions = [
          ...mentions,
          {
            id: user.id,
            name: mentionText,
            email: user.email,
            start: mentionStart,
            end: mentionEnd,
          },
        ];

        setMentions(newMentions);
        onMentionsChange?.(newMentions);

        onChange(newText);
        setShowMentions(false);
        setMentionSearch("");

        // Focus back on textarea
        setTimeout(() => {
          textareaRef.current?.focus();
          const newCursorPos = (beforeAt + mentionText + " ").length;
          textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Handle backspace/delete for mentions
      if (e.key === "Backspace" || e.key === "Delete") {
        const cursorPos = e.currentTarget.selectionStart;
        const deletePos = e.key === "Backspace" ? cursorPos - 1 : cursorPos;

        // Check if we're deleting within a mention
        const mentionAtCursor = mentions.find(
          (m) => deletePos >= m.start && deletePos < m.end
        );

        if (mentionAtCursor) {
          e.preventDefault();
          // Delete the entire mention
          const newText =
            value.substring(0, mentionAtCursor.start) +
            value.substring(mentionAtCursor.end);
          onChange(newText);

          // Remove from mentions array and adjust positions of remaining mentions
          const updatedMentions = mentions
            .filter((m) => m.start !== mentionAtCursor.start)
            .map((m) => {
              if (m.start > mentionAtCursor.end) {
                const offset = mentionAtCursor.end - mentionAtCursor.start;
                return {
                  ...m,
                  start: m.start - offset,
                  end: m.end - offset,
                };
              }
              return m;
            });

          setMentions(updatedMentions);
          onMentionsChange?.(updatedMentions);

          // Set cursor position
          setTimeout(() => {
            textareaRef.current?.setSelectionRange(
              mentionAtCursor.start,
              mentionAtCursor.start
            );
          }, 0);
          return;
        }
      }

      if (
        e.key === "Enter" &&
        !e.shiftKey &&
        !e.metaKey &&
        !e.ctrlKey &&
        !showMentions
      ) {
        e.preventDefault();
        onSubmit?.();
      }
    };

    const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
      if (highlightRef.current) {
        highlightRef.current.scrollTop = e.currentTarget.scrollTop;
      }
    };

    // Filter users based on mention search
    const filteredUsers = users.filter((user) => {
      const fullName =
        `${user.firstName || ""} ${user.lastName || ""}`.toLowerCase();
      const email = user.email.toLowerCase();
      const search = mentionSearch.toLowerCase();
      return fullName.includes(search) || email.includes(search);
    });

    // Render highlighted text
    const renderHighlightedText = () => {
      if (!value) return null;

      const parts: Array<{ text: string; isMention: boolean }> = [];
      let lastIndex = 0;

      // Sort mentions by start position
      const sortedMentions = [...mentions].sort((a, b) => a.start - b.start);

      sortedMentions.forEach((mention) => {
        // Add text before mention
        if (mention.start > lastIndex) {
          parts.push({
            text: value.substring(lastIndex, mention.start),
            isMention: false,
          });
        }
        // Add mention
        parts.push({
          text: value.substring(mention.start, mention.end),
          isMention: true,
        });
        lastIndex = mention.end;
      });

      // Add remaining text
      if (lastIndex < value.length) {
        parts.push({
          text: value.substring(lastIndex),
          isMention: false,
        });
      }

      return parts.map((part, index) => (
        <span
          key={index}
          className={
            part.isMention ? "bg-blue-500/20  !font-bold rounded-sm" : ""
          }
        >
          {part.text}
        </span>
      ));
    };

    console.log("Rendered mentions:", mentions);
    return (
      <div className="relative">
        <div className="relative">
          {/* Highlight layer */}
          <div
            ref={highlightRef}
            className={cn(
              "absolute inset-0 px-3 py-2 text-sm whitespace-pre-wrap break-words overflow-hidden pointer-events-none border border-transparent rounded-md",
              className
            )}
            style={{
              color: "transparent",
              lineHeight: "1.5",
            }}
            aria-hidden="true"
          >
            {renderHighlightedText()}
          </div>

          {/* Textarea */}
          <Textarea
            ref={textareaRef}
            placeholder={placeholder}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onScroll={handleScroll}
            disabled={disabled}
            className={cn(
              "relative bg-transparent caret-foreground resize-none",
              className
            )}
            style={{
              color: "inherit",
            }}
          />
        </div>

        {/* Mentions dropdown */}
        {showMentions && (
          <div className="absolute bottom-full left-0 mb-2 w-80 rounded-md border bg-popover p-0 text-popover-foreground shadow-md z-50">
            <ScrollArea className="max-h-[200px]">
              {filteredUsers.length > 0 ? (
                <div className="p-1">
                  {filteredUsers.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleMentionSelect(user)}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-sm hover:bg-accent text-left"
                    >
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="text-xs">
                          {user.firstName?.charAt(0)}
                          {user.lastName?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {user.firstName} {user.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {user.email}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  No users found
                </div>
              )}
            </ScrollArea>
          </div>
        )}
      </div>
    );
  }
);

MentionTextarea.displayName = "MentionTextarea";
