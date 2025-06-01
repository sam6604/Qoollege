"use client";

import type React from "react";

import { useState, useEffect } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Lightbulb, X } from "lucide-react";

interface TutorialPopoverProps {
  targetRef: React.RefObject<HTMLButtonElement>;
  storageKey: string;
  title: string;
  description: React.ReactNode;
  onDismiss?: () => void;
}

export default function TutorialPopover({
  targetRef,
  storageKey,
  title,
  description,
  onDismiss,
}: TutorialPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasBeenShown, setHasBeenShown] = useState(true); // Default to true to prevent flash

  useEffect(() => {
    if (typeof window !== "undefined") {
      const shown = localStorage.getItem(storageKey);
      if (!shown) {
        setHasBeenShown(false);
        // Delay opening to allow targetRef to be available
        const timer = setTimeout(() => {
          if (targetRef.current) {
            setIsOpen(true);
          }
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, [storageKey, targetRef]);

  const handleDismiss = () => {
    setIsOpen(false);
    if (typeof window !== "undefined") {
      localStorage.setItem(storageKey, "true");
    }
    if (onDismiss) {
      onDismiss();
    }
  };

  if (hasBeenShown || !targetRef.current) {
    return null;
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        {/* Invisible trigger, positioned by the parent or manually opened */}
        <button style={{ display: "none" }} />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        className="w-80 z-50 shadow-xl"
        style={{
          position: "absolute",
          // Position near the target button. Adjust these values as needed.
          // This might need more sophisticated positioning logic if the button moves.
          top:
            targetRef.current.offsetTop + targetRef.current.offsetHeight + 10,
          left:
            targetRef.current.offsetLeft +
            targetRef.current.offsetWidth / 2 -
            160, // 160 is half of PopoverContent width (320px/2)
        }}
      >
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-yellow-500" />
            <h3 className="font-semibold text-md">{title}</h3>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="p-1 h-auto"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="text-sm text-gray-600 space-y-2">{description}</div>
        <Button
          onClick={handleDismiss}
          className="w-full mt-4 bg-primary text-primary-foreground hover:bg-main/90"
        >
          Got it!
        </Button>
      </PopoverContent>
    </Popover>
  );
}
