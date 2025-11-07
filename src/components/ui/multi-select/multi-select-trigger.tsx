import * as React from "react";
import { XCircle, ChevronDown, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PopoverTrigger } from "@/components/ui/popover";
import type { MultiSelectOption, AnimationConfig } from "./multi-select";
import type { VariantProps } from "class-variance-authority";
import { useMemo } from "react";

// Helper function to create badge style - moved outside component to avoid recreation
const createBadgeStyle = (
    animation: number,
    customStyle?: { badgeColor?: string; gradient?: string }
): React.CSSProperties => {
    return {
        animationDuration: `${animation}s`,
        ...(customStyle?.badgeColor && {
            backgroundColor: customStyle.badgeColor,
        }),
        ...(customStyle?.gradient && {
            background: customStyle.gradient,
            color: "white",
        }),
    };
};

interface MultiSelectTriggerProps {
    selectedValues: string[];
    variant?: "default" | "secondary" | "destructive" | "inverted" | null;
    disabled?: boolean;
    placeholder?: string;
    maxCount: number;
    responsiveSettings: {
        maxCount: number;
        hideIcons: boolean;
        compactMode: boolean;
    };
    screenSize: "mobile" | "tablet" | "desktop";
    singleLine?: boolean;
    autoSize?: boolean;
    widthConstraints: {
        minWidth: string;
        maxWidth: string;
        width: string;
    };
    animationConfig?: AnimationConfig;
    animation?: number;
    getOptionByValue: (value: string) => MultiSelectOption | undefined;
    getBadgeAnimationClass: () => string;
    multiSelectVariants: (props?: { variant?: "default" | "secondary" | "destructive" | "inverted" | null }) => string;
    onTogglePopover: () => void;
    onClear: () => void;
    onToggleOption: (value: string) => void;
    onClearExtraOptions: () => void;
    className?: string;
    buttonRef: React.RefObject<HTMLButtonElement | null>;
    ariaProps: {
        role: string;
        "aria-expanded": boolean;
        "aria-haspopup": "listbox";
        "aria-controls"?: string;
        "aria-describedby": string;
        "aria-label": string;
    };
    isPopoverOpen: boolean;
    props: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "animationConfig">;
}

export const MultiSelectTrigger = React.forwardRef<
    HTMLButtonElement,
    MultiSelectTriggerProps
>(
    (
        {
            selectedValues,
            variant,
            disabled,
            placeholder = "Select options",
            responsiveSettings,
            screenSize,
            singleLine,
            autoSize,
            widthConstraints,
            animationConfig,
            animation = 0,
            getOptionByValue,
            getBadgeAnimationClass,
            multiSelectVariants,
            onTogglePopover,
            onClear,
            onToggleOption,
            onClearExtraOptions,
            className,
            buttonRef,
            ariaProps,
            isPopoverOpen,
            props,
        },
        ref
    ) => {
        return (
            <PopoverTrigger asChild>
                <Button
                    ref={buttonRef}
                    {...props}
                    onClick={onTogglePopover}
                    disabled={disabled}
                    {...ariaProps}
                    className={cn(
                        "flex p-1 rounded-md border min-h-10 h-auto items-center justify-between bg-inherit hover:bg-inherit [&_svg]:pointer-events-auto",
                        autoSize ? "w-auto" : "w-full",
                        responsiveSettings.compactMode && "min-h-8 text-sm",
                        screenSize === "mobile" && "min-h-12 text-base",
                        disabled && "opacity-50 cursor-not-allowed",
                        className,
                        "transition-all duration-300 ease-in-out"
                    )}
                    style={{
                        ...widthConstraints,
                        maxWidth: `min(${widthConstraints.maxWidth}, 100%)`,
                    }}>
                    {selectedValues.length > 0 ? (
                        <div className="flex justify-between items-center w-full gap-2 min-w-0">
                            <div
                                className={cn(
                                    "flex items-center gap-1 flex-1 min-w-0",
                                    singleLine
                                        ? "overflow-x-auto multiselect-singleline-scroll"
                                        : "flex-wrap",
                                    responsiveSettings.compactMode && "gap-0.5"
                                )}
                                style={
                                    singleLine
                                        ? {
                                                paddingBottom: "4px",
                                          }
                                        : {}
                                }>
                                {selectedValues
                                    .slice(0, responsiveSettings.maxCount)
                                    .map((value) => {
                                        const option = getOptionByValue(value);
                                        const IconComponent = option?.icon;
                                        const customStyle = option?.style;
                                        if (!option) {
                                            return null;
                                        }
                                        const badgeStyle = useMemo(() => createBadgeStyle(animation, customStyle), [animation, customStyle]);
                                        return (
                                            <Badge
                                                key={value}
                                                className={cn(
                                                    getBadgeAnimationClass(),
                                                    multiSelectVariants({ variant }),
                                                    "px-1.5",
                                                    customStyle?.gradient &&
                                                        "text-white border-transparent",
                                                    responsiveSettings.compactMode &&
                                                        "text-xs py-0.5",
                                                    screenSize === "mobile" &&
                                                        "max-w-[120px] truncate",
                                                    singleLine && "flex-shrink-0 whitespace-nowrap",
                                                    "[&>svg]:pointer-events-auto"
                                                )}
                                                style={{
                                                    ...badgeStyle,
                                                    animationDuration: `${
                                                        animationConfig?.duration || animation
                                                    }s`,
                                                    animationDelay: `${animationConfig?.delay || 0}s`,
                                                }}>
                                                {IconComponent && !responsiveSettings.hideIcons && (
                                                    React.isValidElement(IconComponent)
                                                        ? React.cloneElement(IconComponent as React.ReactElement<{ className?: string; style?: React.CSSProperties }>, {
                                                            className: cn(
                                                                "h-4 w-4 mr-2",
                                                                responsiveSettings.compactMode && "h-3 w-3 mr-1",
                                                                customStyle?.iconColor && "text-current",
                                                                (IconComponent as React.ReactElement<{ className?: string }>).props?.className
                                                            ),
                                                            ...(customStyle?.iconColor && { style: { color: customStyle.iconColor } }),
                                                        })
                                                        : React.createElement(IconComponent as React.ComponentType<{ className?: string; style?: React.CSSProperties }>, {
                                                            className: cn(
                                                                "h-4 w-4 mr-2",
                                                                responsiveSettings.compactMode && "h-3 w-3 mr-1",
                                                                customStyle?.iconColor && "text-current"
                                                            ),
                                                            ...(customStyle?.iconColor && { style: { color: customStyle.iconColor } }),
                                                        })
                                                )}
                                                <span
                                                    className={cn(
                                                        screenSize === "mobile" && "truncate"
                                                    )}>
                                                    {option.label}
                                                </span>
                                                <div
                                                    role="button"
                                                    tabIndex={0}
                                                    onClick={(event) => {
                                                        event.stopPropagation();
                                                        onToggleOption(value);
                                                    }}
                                                    onKeyDown={(event) => {
                                                        if (
                                                            event.key === "Enter" ||
                                                            event.key === " "
                                                        ) {
                                                            event.preventDefault();
                                                            event.stopPropagation();
                                                            onToggleOption(value);
                                                        }
                                                    }}
                                                    aria-label={`Remove ${option.label} from selection`}
                                                    className="ml-2 h-4 w-4 flex items-center justify-center cursor-pointer hover:bg-white/20 rounded-sm p-0 focus:outline-none focus:ring-1 focus:ring-white/50">
                                                    <XCircle
                                                        className={cn(
                                                            "h-3 w-3",
                                                            responsiveSettings.compactMode &&
                                                                "h-2.5 w-2.5"
                                                        )}
                                                    />
                                                </div>
                                            </Badge>
                                        );
                                    })
                                    .filter(Boolean)}
                                {selectedValues.length > responsiveSettings.maxCount && (
                                    <Badge
                                        className={cn(
                                            "bg-transparent text-foreground border-foreground/1 hover:bg-transparent",
                                            getBadgeAnimationClass(),
                                            multiSelectVariants({ variant }),
                                            "px-1.5",
                                            responsiveSettings.compactMode &&
                                                "text-xs py-0.5",
                                            singleLine && "flex-shrink-0 whitespace-nowrap",
                                            "[&>svg]:pointer-events-auto"
                                        )}
                                        style={{
                                            animationDuration: `${
                                                animationConfig?.duration || animation
                                            }s`,
                                            animationDelay: `${animationConfig?.delay || 0}s`,
                                        }}>
                                        {`+ ${
                                            selectedValues.length - responsiveSettings.maxCount
                                        } more`}
                                        <XCircle
                                            className={cn(
                                                "ml-2 h-4 w-4 cursor-pointer",
                                                responsiveSettings.compactMode && "ml-1 h-3 w-3"
                                            )}
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                onClearExtraOptions();
                                            }}
                                        />
                                    </Badge>
                                )}
                            </div>
                            <div className="flex items-center flex-shrink-0 gap-0">
                                <div
                                    role="button"
                                    tabIndex={0}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        onClear();
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            onClear();
                                        }
                                    }}
                                    aria-label={`Clear all ${selectedValues.length} selected options`}
                                    className="flex items-center justify-center h-4 w-4 mx-2 cursor-pointer text-muted-foreground hover:text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1 rounded-sm">
                                    <XIcon className="h-4 w-4" />
                                </div>
                                <Separator
                                    orientation="vertical"
                                    className="flex min-h-6 h-full"
                                />
                                <ChevronDown
                                    className="h-4 mx-2 cursor-pointer text-muted-foreground"
                                    aria-hidden="true"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-between w-full mx-auto">
                            <span className="text-sm text-muted-foreground mx-3">
                                {placeholder}
                            </span>
                            <ChevronDown className="h-4 cursor-pointer text-muted-foreground mx-2" />
                        </div>
                    )}
                </Button>
            </PopoverTrigger>
        );
    }
);

MultiSelectTrigger.displayName = "MultiSelectTrigger";