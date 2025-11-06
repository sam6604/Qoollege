import * as React from "react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent } from "@/components/ui/popover";
import type { MultiSelectOption } from "./multi-select";

interface MultiSelectPopoverProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    modal?: boolean;
    animationConfig?: {
        popoverAnimation?: "scale" | "slide" | "fade" | "flip" | "none";
        duration?: number;
        delay?: number;
    };
    animation?: number;
    screenSize: "mobile" | "tablet" | "desktop";
    widthConstraints: {
        minWidth: string;
        maxWidth: string;
        width: string;
    };
    popoverClassName?: string;
    trigger: React.ReactNode;
    options: React.ReactNode;
    listboxId: string;
    multiSelectId: string;
    triggerDescriptionId: string;
    selectedCountId: string;
    selectedValues: string[];
    getOptionByValue: (value: string) => MultiSelectOption | undefined;
    getAllOptions: () => MultiSelectOption[];
    getPopoverAnimationClass: () => string;
}

export const MultiSelectPopover: React.FC<MultiSelectPopoverProps> = ({
    isOpen,
    onOpenChange,
    modal = false,
    animationConfig,
    animation = 0,
    screenSize,
    widthConstraints,
    popoverClassName,
    trigger,
    options,
    listboxId,
    multiSelectId,
    triggerDescriptionId,
    selectedCountId,
    selectedValues,
    getOptionByValue,
    getAllOptions,
    getPopoverAnimationClass,
}) => {
    return (
        <>
            <div id={triggerDescriptionId} className="sr-only">
                Multi-select dropdown. Use arrow keys to navigate, Enter to select,
                and Escape to close.
            </div>
            <div id={selectedCountId} className="sr-only" aria-live="polite">
                {selectedValues.length === 0
                    ? "No options selected"
                    : `${selectedValues.length} option${
                            selectedValues.length === 1 ? "" : "s"
                      } selected: ${selectedValues
                            .map((value) => getOptionByValue(value)?.label)
                            .filter(Boolean)
                            .join(", ")}`}
            </div>

            <Popover open={isOpen} onOpenChange={onOpenChange} modal={modal}>
                {trigger}
                <PopoverContent
                    id={listboxId}
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Available options"
                    side="bottom"
                    sideOffset={4}
                    collisionPadding={8}
                    avoidCollisions={false}
                    className={cn(
                        "w-auto p-0",
                        getPopoverAnimationClass(),
                        screenSize === "mobile" && "w-[85vw] max-w-[280px]",
                        screenSize === "tablet" && "w-[70vw] max-w-md",
                        screenSize === "desktop" && "min-w-[300px]",
                        popoverClassName
                    )}
                    style={{
                        animationDuration: `${animationConfig?.duration || animation}s`,
                        animationDelay: `${animationConfig?.delay || 0}s`,
                        maxWidth: `min(${widthConstraints.maxWidth}, 85vw)`,
                        maxHeight: screenSize === "mobile" ? "70vh" : "60vh",
                        touchAction: "manipulation",
                    }}
                    align="start"
                    onEscapeKeyDown={() => onOpenChange(false)}>
                    {options}
                </PopoverContent>
            </Popover>
        </>
    );
};

MultiSelectPopover.displayName = "MultiSelectPopover";


