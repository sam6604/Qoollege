import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { WandSparkles } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { MultiSelectTrigger } from "./multi-select-trigger";
import { MultiSelectPopover } from "./multi-select-popover";
import { MultiSelectOptions } from "./multi-select-options";

/**
 * Animation types and configurations
 */
export interface AnimationConfig {
    /** Badge animation type */
    badgeAnimation?: "bounce" | "pulse" | "wiggle" | "fade" | "slide" | "none";
    /** Popover animation type */
    popoverAnimation?: "scale" | "slide" | "fade" | "flip" | "none";
    /** Option hover animation type */
    optionHoverAnimation?: "highlight" | "scale" | "glow" | "none";
    /** Animation duration in seconds */
    duration?: number;
    /** Animation delay in seconds */
    delay?: number;
}

/**
 * Variants for the multi-select component to handle different styles.
 * Uses class-variance-authority (cva) to define different styles based on "variant" prop.
 */
export const multiSelectVariants = cva(
    "m-1 transition-all duration-300 ease-in-out",
    {
        variants: {
            variant: {
                default:
                    "border-foreground/10 text-foreground bg-card hover:bg-card/80",
                secondary:
                    "border-foreground/10 bg-secondary text-secondary-foreground hover:bg-secondary/80",
                destructive:
                    "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
                inverted: "inverted",
            },
            badgeAnimation: {
                bounce: "hover:-translate-y-1 hover:scale-110",
                pulse: "hover:animate-pulse",
                wiggle: "hover:animate-wiggle",
                fade: "hover:opacity-80",
                slide: "hover:translate-x-1",
                none: "",
            },
        },
        defaultVariants: {
            variant: "default",
            badgeAnimation: "bounce",
        },
    }
);

/**
 * Option interface for MultiSelect component
 */
export interface MultiSelectOption {
    /** The text to display for the option. */
    label: string;
    /** The unique value associated with the option. */
    value: string;
    /** Optional icon component to display alongside the option. */
    icon?: React.ComponentType<{ className?: string }>;
    /** Whether this option is disabled */
    disabled?: boolean;
    /** Custom styling for the option */
    style?: {
        /** Custom badge color */
        badgeColor?: string;
        /** Custom icon color */
        iconColor?: string;
        /** Gradient background for badge */
        gradient?: string;
    };
}

/**
 * Group interface for organizing options
 */
export interface MultiSelectGroup {
    /** Group heading */
    heading: string;
    /** Options in this group */
    options: MultiSelectOption[];
}

/**
 * Props for MultiSelect component
 */
export interface MultiSelectProps
    extends Omit<
            React.ButtonHTMLAttributes<HTMLButtonElement>,
            "animationConfig"
        >,
        VariantProps<typeof multiSelectVariants> {
    /**
     * An array of option objects or groups to be displayed in the multi-select component.
     */
    options: MultiSelectOption[] | MultiSelectGroup[];
    /**
     * Callback function triggered when the selected values change.
     * Receives an array of the new selected values.
     */
    onValueChange: (value: string[]) => void;

    /** The default selected values when the component mounts. */
    defaultValue?: string[];

    /**
     * Placeholder text to be displayed when no values are selected.
     * Optional, defaults to "Select options".
     */
    placeholder?: string;

    /**
     * Animation duration in seconds for the visual effects (e.g., bouncing badges).
     * Optional, defaults to 0 (no animation).
     */
    animation?: number;

    /**
     * Advanced animation configuration for different component parts.
     * Optional, allows fine-tuning of various animation effects.
     */
    animationConfig?: AnimationConfig;

    /**
     * Maximum number of items to display. Extra selected items will be summarized.
     * Optional, defaults to 3.
     */
    maxCount?: number;

    /**
     * The modality of the popover. When set to true, interaction with outside elements
     * will be disabled and only popover content will be visible to screen readers.
     * Optional, defaults to false.
     */
    modalPopover?: boolean;

    /**
     * If true, renders the multi-select component as a child of another component.
     * Optional, defaults to false.
     */
    asChild?: boolean;

    /**
     * Additional class names to apply custom styles to the multi-select component.
     * Optional, can be used to add custom styles.
     */
    className?: string;

    /**
     * If true, disables the select all functionality.
     * Optional, defaults to false.
     */
    hideSelectAll?: boolean;

    /**
     * If true, shows search functionality in the popover.
     * If false, hides the search input completely.
     * Optional, defaults to true.
     */
    searchable?: boolean;

    /**
     * Custom empty state message when no options match search.
     * Optional, defaults to "No results found."
     */
    emptyIndicator?: React.ReactNode;

    /**
     * If true, allows the component to grow and shrink with its content.
     * If false, uses fixed width behavior.
     * Optional, defaults to false.
     */
    autoSize?: boolean;

    /**
     * If true, shows badges in a single line with horizontal scroll.
     * If false, badges wrap to multiple lines.
     * Optional, defaults to false.
     */
    singleLine?: boolean;

    /**
     * Custom CSS class for the popover content.
     * Optional, can be used to customize popover appearance.
     */
    popoverClassName?: string;

    /**
     * If true, disables the component completely.
     * Optional, defaults to false.
     */
    disabled?: boolean;

    /**
     * Responsive configuration for different screen sizes.
     * Allows customizing maxCount and other properties based on viewport.
     * Can be boolean true for default responsive behavior or an object for custom configuration.
     */
    responsive?:
        | boolean
        | {
                /** Configuration for mobile devices (< 640px) */
                mobile?: {
                    maxCount?: number;
                    hideIcons?: boolean;
                    compactMode?: boolean;
                };
                /** Configuration for tablet devices (640px - 1024px) */
                tablet?: {
                    maxCount?: number;
                    hideIcons?: boolean;
                    compactMode?: boolean;
                };
                /** Configuration for desktop devices (> 1024px) */
                desktop?: {
                    maxCount?: number;
                    hideIcons?: boolean;
                    compactMode?: boolean;
                };
          };

    /**
     * Minimum width for the component.
     * Optional, defaults to auto-sizing based on content.
     * When set, component will not shrink below this width.
     */
    minWidth?: string;

    /**
     * Maximum width for the component.
     * Optional, defaults to 100% of container.
     * Component will not exceed container boundaries.
     */
    maxWidth?: string;

    /**
     * If true, automatically removes duplicate options based on their value.
     * Optional, defaults to false (shows warning in dev mode instead).
     */
    deduplicateOptions?: boolean;

    /**
     * If true, the component will reset its internal state when defaultValue changes.
     * Useful for React Hook Form integration and form reset functionality.
     * Optional, defaults to true.
     */
    resetOnDefaultValueChange?: boolean;

    /**
     * If true, automatically closes the popover after selecting an option.
     * Useful for single-selection-like behavior or mobile UX.
     * Optional, defaults to false.
     */
    closeOnSelect?: boolean;

    /**
     * Maximum number of selections allowed.
     * When set, selection will be prevented once this limit is reached.
     * Optional, defaults to undefined (no limit).
     */
    maxSelections?: number;

    /**
     * Callback function triggered when validation fails (e.g., max selections exceeded).
     * Receives the validation error message or null when validation passes.
     * Optional, useful for displaying validation messages in parent components.
     */
    onValidationError?: (errorMessage: string | null) => void;
}

/**
 * Imperative methods exposed through ref
 */
export interface MultiSelectRef {
    /**
     * Programmatically reset the component to its default value
     */
    reset: () => void;
    /**
     * Get current selected values
     */
    getSelectedValues: () => string[];
    /**
     * Set selected values programmatically
     */
    setSelectedValues: (values: string[]) => void;
    /**
     * Clear all selected values
     */
    clear: () => void;
    /**
     * Focus the component
     */
    focus: () => void;
}

export const MultiSelect = React.forwardRef<MultiSelectRef, MultiSelectProps>(
    (
        {
            options,
            onValueChange,
            variant,
            defaultValue = [],
            placeholder = "Select options",
            animation = 0,
            animationConfig,
            maxCount = 3,
            modalPopover = false,
            asChild = false,
            className,
            hideSelectAll = false,
            searchable = true,
            emptyIndicator,
            autoSize = false,
            singleLine = false,
            popoverClassName,
            disabled = false,
            responsive,
            minWidth,
            maxWidth,
            deduplicateOptions = false,
            resetOnDefaultValueChange = true,
            closeOnSelect = false,
            maxSelections,
            onValidationError,
            ...props
        },
        ref
    ) => {
        const [selectedValues, setSelectedValues] =
            React.useState<string[]>(defaultValue);
        const [isPopoverOpen, setIsPopoverOpen] = React.useState(false);
        const [isAnimating, setIsAnimating] = React.useState(false);
        const [searchValue, setSearchValue] = React.useState("");

        const [politeMessage, setPoliteMessage] = React.useState("");
        const [assertiveMessage, setAssertiveMessage] = React.useState("");
        const prevSelectedCount = React.useRef(selectedValues.length);
        const prevIsOpen = React.useRef(isPopoverOpen);
        const prevSearchValue = React.useRef(searchValue);

        const announce = React.useCallback(
            (message: string, priority: "polite" | "assertive" = "polite") => {
                if (priority === "assertive") {
                    setAssertiveMessage(message);
                    setTimeout(() => setAssertiveMessage(""), 100);
                } else {
                    setPoliteMessage(message);
                    setTimeout(() => setPoliteMessage(""), 100);
                }
            },
            []
        );

        const multiSelectId = React.useId();
        const listboxId = `${multiSelectId}-listbox`;
        const triggerDescriptionId = `${multiSelectId}-description`;
        const selectedCountId = `${multiSelectId}-count`;

        const prevDefaultValueRef = React.useRef<string[]>(defaultValue);
        const hasCheckedInitialValue = React.useRef(false);

        // Check on initial mount if defaultValue exceeds maxSelections
        React.useEffect(() => {
            if (!hasCheckedInitialValue.current && maxSelections !== undefined && defaultValue.length > maxSelections) {
                const limitedValues = defaultValue.slice(0, maxSelections);
                setSelectedValues(limitedValues);
                onValueChange(limitedValues);
                if (onValidationError) {
                    onValidationError(`You can select up to ${maxSelections} states only`);
                }
                hasCheckedInitialValue.current = true;
            }
        }, [maxSelections, defaultValue.length, onValueChange, onValidationError]);

        const isGroupedOptions = React.useCallback(
            (
                opts: MultiSelectOption[] | MultiSelectGroup[]
            ): opts is MultiSelectGroup[] => {
                return opts.length > 0 && "heading" in opts[0];
            },
            []
        );

        const arraysEqual = React.useCallback(
            (a: string[], b: string[]): boolean => {
                if (a.length !== b.length) return false;
                const sortedA = [...a].sort();
                const sortedB = [...b].sort();
                return sortedA.every((val, index) => val === sortedB[index]);
            },
            []
        );

        const resetToDefault = React.useCallback(() => {
            setSelectedValues(defaultValue);
            setIsPopoverOpen(false);
            setSearchValue("");
            onValueChange(defaultValue);
        }, [defaultValue, onValueChange]);

        const buttonRef = React.useRef<HTMLButtonElement>(null);

        React.useImperativeHandle(
            ref,
            () => ({
                reset: resetToDefault,
                getSelectedValues: () => selectedValues,
                setSelectedValues: (values: string[]) => {
                    setSelectedValues(values);
                    onValueChange(values);
                },
                clear: () => {
                    setSelectedValues([]);
                    onValueChange([]);
                },
                focus: () => {
                    if (buttonRef.current) {
                        buttonRef.current.focus();
                        const originalOutline = buttonRef.current.style.outline;
                        const originalOutlineOffset =
                            buttonRef.current.style.outlineOffset;
                        buttonRef.current.style.outline = "2px solid hsl(var(--ring))";
                        buttonRef.current.style.outlineOffset = "2px";
                        setTimeout(() => {
                            if (buttonRef.current) {
                                buttonRef.current.style.outline = originalOutline;
                                buttonRef.current.style.outlineOffset =
                                    originalOutlineOffset;
                            }
                        }, 1000);
                    }
                },
            }),
            [resetToDefault, selectedValues, onValueChange]
        );

        const [screenSize, setScreenSize] = React.useState<
            "mobile" | "tablet" | "desktop"
        >("desktop");

        React.useEffect(() => {
            if (typeof window === "undefined") return; // SSR safe guard
          
            const handleResize = () => {
              const width = window.innerWidth;
              setScreenSize(width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop");
            };
          
            handleResize();
          
            if (typeof window !== "undefined") {
              window.addEventListener("resize", handleResize);
              return () => {
                if (typeof window !== "undefined") {
                  window.removeEventListener("resize", handleResize);
                }
              };
            }
          }, []);
          
          

        const getResponsiveSettings = () => {
            if (!responsive) {
                return {
                    maxCount: maxCount,
                    hideIcons: false,
                    compactMode: false,
                };
            }
            if (responsive === true) {
                const defaultResponsive = {
                    mobile: { maxCount: 2, hideIcons: false, compactMode: true },
                    tablet: { maxCount: 4, hideIcons: false, compactMode: false },
                    desktop: { maxCount: 6, hideIcons: false, compactMode: false },
                };
                const currentSettings = defaultResponsive[screenSize];
                return {
                    maxCount: currentSettings?.maxCount ?? maxCount,
                    hideIcons: currentSettings?.hideIcons ?? false,
                    compactMode: currentSettings?.compactMode ?? false,
                };
            }
            const currentSettings = responsive[screenSize];
            return {
                maxCount: currentSettings?.maxCount ?? maxCount,
                hideIcons: currentSettings?.hideIcons ?? false,
                compactMode: currentSettings?.compactMode ?? false,
            };
        };

        const responsiveSettings = getResponsiveSettings();

        const getBadgeAnimationClass = () => {
            if (animationConfig?.badgeAnimation) {
                switch (animationConfig.badgeAnimation) {
                    case "bounce":
                        return isAnimating
                            ? "animate-bounce"
                            : "hover:-translate-y-1 hover:scale-110";
                    case "pulse":
                        return "hover:animate-pulse";
                    case "wiggle":
                        return "hover:animate-wiggle";
                    case "fade":
                        return "hover:opacity-80";
                    case "slide":
                        return "hover:translate-x-1";
                    case "none":
                        return "";
                    default:
                        return "";
                }
            }
            return isAnimating ? "animate-bounce" : "";
        };

        const getPopoverAnimationClass = () => {
            if (animationConfig?.popoverAnimation) {
                switch (animationConfig.popoverAnimation) {
                    case "scale":
                        return "animate-scaleIn";
                    case "slide":
                        return "animate-slideInDown";
                    case "fade":
                        return "animate-fadeIn";
                    case "flip":
                        return "animate-flipIn";
                    case "none":
                        return "";
                    default:
                        return "";
                }
            }
            return "";
        };

        const getAllOptions = React.useCallback((): MultiSelectOption[] => {
            if (options.length === 0) return [];
            let allOptions: MultiSelectOption[];
            if (isGroupedOptions(options)) {
                allOptions = options.flatMap((group) => group.options);
            } else {
                allOptions = options;
            }
            const valueSet = new Set<string>();
            const duplicates: string[] = [];
            const uniqueOptions: MultiSelectOption[] = [];
            allOptions.forEach((option) => {
                if (valueSet.has(option.value)) {
                    duplicates.push(option.value);
                    if (!deduplicateOptions) {
                        uniqueOptions.push(option);
                    }
                } else {
                    valueSet.add(option.value);
                    uniqueOptions.push(option);
                }
            });
            if (process.env.NODE_ENV === "development" && duplicates.length > 0) {
                const action = deduplicateOptions
                    ? "automatically removed"
                    : "detected";
                console.warn(
                    `MultiSelect: Duplicate option values ${action}: ${duplicates.join(
                        ", "
                    )}. ` +
                        `${
                            deduplicateOptions
                                ? "Duplicates have been removed automatically."
                                : "This may cause unexpected behavior. Consider setting 'deduplicateOptions={true}' or ensure all option values are unique."
                        }`
                );
            }
            return deduplicateOptions ? uniqueOptions : allOptions;
        }, [options, deduplicateOptions, isGroupedOptions]);

        const getOptionByValue = React.useCallback(
            (value: string): MultiSelectOption | undefined => {
                const option = getAllOptions().find((option) => option.value === value);
                if (!option && process.env.NODE_ENV === "development") {
                    console.warn(
                        `MultiSelect: Option with value "${value}" not found in options list`
                    );
                }
                return option;
            },
            [getAllOptions]
        );

        const filteredOptions = React.useMemo(() => {
            if (!searchable || !searchValue) return options;
            if (options.length === 0) return [];
            if (isGroupedOptions(options)) {
                return options
                    .map((group) => ({
                        ...group,
                        options: group.options.filter(
                            (option) =>
                                option.label
                                    .toLowerCase()
                                    .includes(searchValue.toLowerCase()) ||
                                option.value.toLowerCase().includes(searchValue.toLowerCase())
                        ),
                    }))
                    .filter((group) => group.options.length > 0);
            }
            return options.filter(
                (option) =>
                    option.label.toLowerCase().includes(searchValue.toLowerCase()) ||
                    option.value.toLowerCase().includes(searchValue.toLowerCase())
            );
        }, [options, searchValue, searchable, isGroupedOptions]);

        const handleInputKeyDown = (
            event: React.KeyboardEvent<HTMLInputElement>
        ) => {
            if (event.key === "Enter") {
                setIsPopoverOpen(true);
            } else if (event.key === "Backspace" && !event.currentTarget.value) {
                const newSelectedValues = [...selectedValues];
                newSelectedValues.pop();
                setSelectedValues(newSelectedValues);
                onValueChange(newSelectedValues);
            }
        };

        const toggleOption = (optionValue: string) => {
            if (disabled) return;
            const option = getOptionByValue(optionValue);
            if (option?.disabled) return;
            
            // Check if we're trying to add a new selection (not remove)
            const isAdding = !selectedValues.includes(optionValue);
            
            // If adding and maxSelections is set, check if we've reached the limit
            if (isAdding && maxSelections !== undefined && selectedValues.length >= maxSelections) {
                // Validation failed - notify parent if callback provided
                if (onValidationError) {
                    onValidationError(`You can select up to ${maxSelections} states only`);
                }
                return; // Prevent selection
            }
            
            const newSelectedValues = isAdding
                ? [...selectedValues, optionValue]
                : selectedValues.filter((value) => value !== optionValue);
            
            // Clear validation error if we're removing or successfully adding (and still within limit)
            if (onValidationError && (!isAdding || (maxSelections !== undefined && newSelectedValues.length <= maxSelections))) {
                onValidationError(null);
            }
            
            setSelectedValues(newSelectedValues);
            onValueChange(newSelectedValues);
            if (closeOnSelect) {
                setIsPopoverOpen(false);
            }
        };

        const handleClear = () => {
            if (disabled) return;
            setSelectedValues([]);
            onValueChange([]);
            // Clear validation error when clearing
            if (onValidationError) {
                onValidationError(null);
            }
        };

        const handleTogglePopover = () => {
            if (disabled) return;
            setIsPopoverOpen((prev) => !prev);
        };

        const clearExtraOptions = () => {
            if (disabled) return;
            const newSelectedValues = selectedValues.slice(
                0,
                responsiveSettings.maxCount
            );
            setSelectedValues(newSelectedValues);
            onValueChange(newSelectedValues);
        };

        const toggleAll = () => {
            if (disabled) return;
            const allOptions = getAllOptions().filter((option) => !option.disabled);
            if (selectedValues.length === allOptions.length) {
                handleClear();
                // Clear validation error when clearing
                if (onValidationError) {
                    onValidationError(null);
                }
            } else {
                // If maxSelections is set, limit the selections
                let allValues = allOptions.map((option) => option.value);
                if (maxSelections !== undefined && allValues.length > maxSelections) {
                    allValues = allValues.slice(0, maxSelections);
                    // Notify parent about validation error
                    if (onValidationError) {
                        onValidationError(`You can select up to ${maxSelections} states only`);
                    }
                } else {
                    // Clear validation error if within limit
                    if (onValidationError) {
                        onValidationError(null);
                    }
                }
                setSelectedValues(allValues);
                onValueChange(allValues);
            }

            if (closeOnSelect) {
                setIsPopoverOpen(false);
            }
        };

        React.useEffect(() => {
            if (!resetOnDefaultValueChange) return;
            const prevDefaultValue = prevDefaultValueRef.current;
            if (!arraysEqual(prevDefaultValue, defaultValue)) {
                if (!arraysEqual(selectedValues, defaultValue)) {
                    // Check if defaultValue exceeds maxSelections
                    if (maxSelections !== undefined && defaultValue.length > maxSelections) {
                        // Limit to maxSelections and notify parent
                        const limitedValues = defaultValue.slice(0, maxSelections);
                        setSelectedValues(limitedValues);
                        onValueChange(limitedValues);
                        if (onValidationError) {
                            onValidationError(`You can select up to ${maxSelections} states only`);
                        }
                    } else {
                        setSelectedValues(defaultValue);
                        // Clear validation error if within limit
                        if (onValidationError && defaultValue.length <= (maxSelections || Infinity)) {
                            onValidationError(null);
                        }
                    }
                }
                prevDefaultValueRef.current = [...defaultValue];
            }
        }, [defaultValue, selectedValues, arraysEqual, resetOnDefaultValueChange, maxSelections, onValidationError, onValueChange]);

        const getWidthConstraints = () => {
            const defaultMinWidth = screenSize === "mobile" ? "0px" : "200px";
            const effectiveMinWidth = minWidth || defaultMinWidth;
            const effectiveMaxWidth = maxWidth || "100%";
            return {
                minWidth: effectiveMinWidth,
                maxWidth: effectiveMaxWidth,
                width: autoSize ? "auto" : "100%",
            };
        };

        const widthConstraints = getWidthConstraints();

        React.useEffect(() => {
            if (!isPopoverOpen) {
                setSearchValue("");
            }
        }, [isPopoverOpen]);

        React.useEffect(() => {
            const selectedCount = selectedValues.length;
            const allOptions = getAllOptions();
            const totalOptions = allOptions.filter((opt) => !opt.disabled).length;
            if (selectedCount !== prevSelectedCount.current) {
                const diff = selectedCount - prevSelectedCount.current;
                if (diff > 0) {
                    const addedItems = selectedValues.slice(-diff);
                    const addedLabels = addedItems
                        .map(
                            (value) => allOptions.find((opt) => opt.value === value)?.label
                        )
                        .filter(Boolean);

                    if (addedLabels.length === 1) {
                        announce(
                            `${addedLabels[0]} selected. ${selectedCount} of ${totalOptions} options selected.`
                        );
                    } else {
                        announce(
                            `${addedLabels.length} options selected. ${selectedCount} of ${totalOptions} total selected.`
                        );
                    }
                } else if (diff < 0) {
                    announce(
                        `Option removed. ${selectedCount} of ${totalOptions} options selected.`
                    );
                }
                prevSelectedCount.current = selectedCount;
            }

            if (isPopoverOpen !== prevIsOpen.current) {
                if (isPopoverOpen) {
                    announce(
                        `Dropdown opened. ${totalOptions} options available. Use arrow keys to navigate.`
                    );
                } else {
                    announce("Dropdown closed.");
                }
                prevIsOpen.current = isPopoverOpen;
            }

            if (
                searchValue !== prevSearchValue.current &&
                searchValue !== undefined
            ) {
                if (searchValue && isPopoverOpen) {
                    const filteredCount = allOptions.filter(
                        (opt) =>
                            opt.label.toLowerCase().includes(searchValue.toLowerCase()) ||
                            opt.value.toLowerCase().includes(searchValue.toLowerCase())
                    ).length;

                    announce(
                        `${filteredCount} option${
                            filteredCount === 1 ? "" : "s"
                        } found for "${searchValue}"`
                    );
                }
                prevSearchValue.current = searchValue;
            }
        }, [selectedValues, isPopoverOpen, searchValue, announce, getAllOptions]);

        return (
            <>
                <div className="sr-only">
                    <div aria-live="polite" aria-atomic="true" role="status">
                        {politeMessage}
                    </div>
                    <div aria-live="assertive" aria-atomic="true" role="alert">
                        {assertiveMessage}
                    </div>
                </div>

                <MultiSelectPopover
                    isOpen={isPopoverOpen}
                    onOpenChange={setIsPopoverOpen}
                    modal={modalPopover}
                    animationConfig={animationConfig}
                    animation={animation}
                    screenSize={screenSize}
                    widthConstraints={widthConstraints}
                    popoverClassName={popoverClassName}
                    trigger={
                        <MultiSelectTrigger
                            selectedValues={selectedValues}
                            variant={variant}
                            disabled={disabled}
                            placeholder={placeholder}
                            maxCount={maxCount}
                            responsiveSettings={responsiveSettings}
                            screenSize={screenSize}
                            singleLine={singleLine}
                            autoSize={autoSize}
                            widthConstraints={widthConstraints}
                            animationConfig={animationConfig}
                            animation={animation}
                            getOptionByValue={getOptionByValue}
                        getBadgeAnimationClass={getBadgeAnimationClass}
                        multiSelectVariants={(props) => multiSelectVariants(props)}
                        onTogglePopover={handleTogglePopover}
                            onClear={handleClear}
                            onToggleOption={toggleOption}
                            onClearExtraOptions={clearExtraOptions}
                            className={className}
                            buttonRef={buttonRef}
                            ariaProps={{
                                role: "combobox",
                                "aria-expanded": isPopoverOpen,
                                "aria-haspopup": "listbox",
                                "aria-controls": isPopoverOpen ? listboxId : undefined,
                                "aria-describedby": `${triggerDescriptionId} ${selectedCountId}`,
                                "aria-label": `Multi-select: ${selectedValues.length} of ${getAllOptions().length} options selected. ${placeholder}`,
                            }}
                            isPopoverOpen={isPopoverOpen}
                            props={props}
                        />
                    }
                    options={
                        <MultiSelectOptions
                            options={options}
                            selectedValues={selectedValues}
                            searchValue={searchValue}
                            onSearchChange={setSearchValue}
                            searchable={searchable}
                            emptyIndicator={emptyIndicator}
                            hideSelectAll={hideSelectAll}
                            isGroupedOptions={isGroupedOptions}
                            filteredOptions={filteredOptions}
                            getAllOptions={getAllOptions}
                            onToggleOption={toggleOption}
                            onToggleAll={toggleAll}
                            onClear={handleClear}
                            onClose={() => setIsPopoverOpen(false)}
                            onInputKeyDown={handleInputKeyDown}
                            screenSize={screenSize}
                            multiSelectId={multiSelectId}
                        />
                    }
                    listboxId={listboxId}
                    multiSelectId={multiSelectId}
                    triggerDescriptionId={triggerDescriptionId}
                    selectedCountId={selectedCountId}
                    selectedValues={selectedValues}
                    getOptionByValue={getOptionByValue}
                    getAllOptions={getAllOptions}
                    getPopoverAnimationClass={getPopoverAnimationClass}
                />
                {animation > 0 && selectedValues.length > 0 && (
                    <WandSparkles
                        className={cn(
                            "cursor-pointer my-2 text-foreground bg-background w-3 h-3",
                            !isAnimating && "text-muted-foreground"
                        )}
                        onClick={() => setIsAnimating(!isAnimating)}
                    />
                )}
            </>
        );
    }
);

MultiSelect.displayName = "MultiSelect";

