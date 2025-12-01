"use client";
import { XIcon } from "lucide-react";
import React, { useState } from "react";

interface TagsInputProps {
  defaultValue?: string[];
  onTagsChange?: (tags: string[]) => void;
  className?: string;
  disabled?: (tag: string) => boolean;
  placeholder?: string;
}

export function TagsInput(props: TagsInputProps) {
  const {
    defaultValue = [],
    onTagsChange,
    disabled,
    placeholder = "Type and hit enter",
  } = props;
  const [inputValue, setInputValue] = useState<string>("");
  const [tags, setTags] = useState<string[]>(defaultValue);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
  };

  const handleInputKeyPress = (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Enter" && inputValue.trim() !== "") {
      event.preventDefault();
      const rawTag = inputValue.trim();

      // Sanitize and validate the tag
      const sanitizedTag = sanitizeTag(rawTag);

      if (!isValidTag(sanitizedTag)) {
        // Invalid tag - silently reject (could also show error message)
        setInputValue("");
        return;
      }

      // Prevent duplicate tags
      if (!tags.includes(sanitizedTag)) {
        addTag(sanitizedTag);
      }
      setInputValue("");
    } else if (
      event.key === "Backspace" &&
      inputValue === "" &&
      tags.length > 0
    ) {
      // Remove last tag on backspace when input is empty
      event.preventDefault();
      removeTag(tags.length - 1);
    }
  };

  /**
   * Sanitize tag to prevent XSS attacks
   * Removes HTML tags, script tags, and dangerous characters
   */
  const sanitizeTag = (tag: string): string => {
    return tag
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/[<>"'`]/g, "") // Remove dangerous characters that could break HTML
      .replace(/javascript:/gi, "") // Remove javascript: protocol
      .replace(/on\w+=/gi, "") // Remove event handlers like onclick=
      .trim();
  };

  /**
   * Validate tag meets security and business requirements:
   * - Length between 1-50 characters (prevents DoS and UI overflow)
   * - Only alphanumeric, spaces, hyphens, underscores, and periods
   * - No leading/trailing whitespace after sanitization
   */
  const isValidTag = (tag: string) => {
    // Check length constraints
    if (tag.length === 0 || tag.length > 50) {
      return false;
    }

    // Only allow safe characters: letters, numbers, spaces, hyphens, underscores, periods
    // This prevents SQL injection, XSS, and other injection attacks
    const safePattern = /^[a-zA-Z0-9\s\-_.]+$/;
    if (!safePattern.test(tag)) {
      return false;
    }

    // Additional check: no control characters or other invisible characters
    if (/[\u0000-\u001F\u007F-\u009F]/.test(tag)) {
      return false;
    }

    return true;
  };

  const addTag = (tagName: string) => {
    const updatedTags = [...tags, tagName];
    setTags(updatedTags);
    if (onTagsChange) {
      onTagsChange(updatedTags);
    }
  };

  const removeTag = (tagIndex: number) => {
    const updatedTags = tags.filter((_, index) => index !== tagIndex);
    setTags(updatedTags);
    if (onTagsChange) {
      onTagsChange(updatedTags);
    }
  };

  return (
    <div className={`w-full ${props.className}`}>
      <div className="bg-background flex flex-wrap gap-2 rounded-lg border p-2 min-h-[42px] focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 transition-all">
        {tags.map((tag, index) => (
          <div
            key={index}
            className="bg-primary/10 text-primary flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium transition-colors hover:bg-primary/20"
          >
            <span>{tag}</span>
            <button
              type="button"
              className="cursor-pointer transition-colors hover:text-destructive rounded-full hover:bg-destructive/10 p-0.5"
              onClick={() => (disabled?.(tag) ? null : removeTag(index))}
              disabled={disabled?.(tag)}
            >
              <XIcon
                className={`size-3 ${disabled?.(tag) ? "text-muted-foreground cursor-not-allowed" : ""}`}
              />
            </button>
          </div>
        ))}
        <input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onKeyDown={handleInputKeyPress}
          className="min-w-[120px] flex-1 border-none bg-transparent text-sm focus:outline-none placeholder:text-muted-foreground"
          placeholder={tags.length === 0 ? placeholder : ""}
        />
      </div>
      {/* {tags.length > 0 && (
        <p className="text-xs text-muted-foreground mt-1.5">
          {tags.length} tag{tags.length !== 1 ? "s" : ""} • Press Backspace to
          remove last tag
        </p>
      )} */}
    </div>
  );
}
