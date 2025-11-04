import * as React from "react";
import { CheckIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
} from "@/components/ui/command";
import type { MultiSelectOption, MultiSelectGroup } from "./multi-select";

interface MultiSelectOptionsProps {
    options: MultiSelectOption[] | MultiSelectGroup[];
    selectedValues: string[];
    searchValue: string;
    onSearchChange: (value: string) => void;
    searchable?: boolean;
    emptyIndicator?: React.ReactNode;
    hideSelectAll?: boolean;
    isGroupedOptions: (
        opts: MultiSelectOption[] | MultiSelectGroup[]
    ) => opts is MultiSelectGroup[];
    filteredOptions: MultiSelectOption[] | MultiSelectGroup[];
    getAllOptions: () => MultiSelectOption[];
    onToggleOption: (value: string) => void;
    onToggleAll: () => void;
    onClear: () => void;
    onClose: () => void;
    onInputKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
    screenSize: "mobile" | "tablet" | "desktop";
    multiSelectId: string;
}

export const MultiSelectOptions: React.FC<MultiSelectOptionsProps> = ({
    selectedValues,
    searchValue,
    onSearchChange,
    searchable = true,
    emptyIndicator,
    hideSelectAll = false,
    isGroupedOptions,
    filteredOptions,
    getAllOptions,
    onToggleOption,
    onToggleAll,
    onClear,
    onClose,
    onInputKeyDown,
    screenSize,
    multiSelectId,
}) => {
    return (
        <Command>
            {searchable && (
                <CommandInput
                    placeholder="Search options..."
                    onKeyDown={onInputKeyDown}
                    value={searchValue}
                    onValueChange={onSearchChange}
                    aria-label="Search through available options"
                    aria-describedby={`${multiSelectId}-search-help`}
                />
            )}
            {searchable && (
                <div id={`${multiSelectId}-search-help`} className="sr-only">
                    Type to filter options. Use arrow keys to navigate results.
                </div>
            )}
            <CommandList
                className={cn(
                    "max-h-[40vh] overflow-y-auto multiselect-scrollbar",
                    screenSize === "mobile" && "max-h-[50vh]",
                    "overscroll-behavior-y-contain"
                )}>
                <CommandEmpty>
                    {emptyIndicator || "No results found."}
                </CommandEmpty>{" "}
                {!hideSelectAll && !searchValue && (
                    <CommandGroup>
                        <CommandItem
                            key="all"
                            onSelect={onToggleAll}
                            role="option"
                            aria-selected={
                                selectedValues.length ===
                                getAllOptions().filter((opt) => !opt.disabled).length
                            }
                            aria-label={`Select all ${getAllOptions().length} options`}
                            className="cursor-pointer">
                            <div
                                className={cn(
                                    "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                    selectedValues.length ===
                                        getAllOptions().filter((opt) => !opt.disabled).length
                                        ? "bg-primary text-primary-foreground"
                                        : "opacity-50 [&_svg]:invisible"
                                )}
                                aria-hidden="true">
                                <CheckIcon className="h-4 w-4" />
                            </div>
                            <span>
                                (Select All
                                {getAllOptions().length > 20
                                    ? ` - ${getAllOptions().length} options`
                                    : ""}
                                )
                            </span>
                        </CommandItem>
                    </CommandGroup>
                )}
                {isGroupedOptions(filteredOptions) ? (
                    filteredOptions.map((group) => (
                        <CommandGroup key={group.heading} heading={group.heading}>
                            {group.options.map((option) => {
                                const isSelected = selectedValues.includes(option.value);
                                return (
                                    <CommandItem
                                        key={option.value}
                                        onSelect={() => onToggleOption(option.value)}
                                        role="option"
                                        aria-selected={isSelected}
                                        aria-disabled={option.disabled}
                                        aria-label={`${option.label}${
                                            isSelected ? ", selected" : ", not selected"
                                        }${option.disabled ? ", disabled" : ""}`}
                                        className={cn(
                                            "cursor-pointer",
                                            option.disabled && "opacity-50 cursor-not-allowed"
                                        )}
                                        disabled={option.disabled}>
                                        <div
                                            className={cn(
                                                "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                                isSelected
                                                    ? "bg-primary text-primary-foreground"
                                                    : "opacity-50 [&_svg]:invisible"
                                            )}
                                            aria-hidden="true">
                                            <CheckIcon className="h-4 w-4" />
                                        </div>
                                        {option.icon && React.isValidElement(option.icon) &&
                                            React.cloneElement(option.icon as React.ReactElement<{ className?: string; "aria-hidden"?: string }>, {
                                                className: "mr-2 h-4 w-4 text-muted-foreground",
                                                "aria-hidden": "true",
                                            })
                                        }
                                        <span>{option.label}</span>
                                    </CommandItem>
                                );
                            })}
                        </CommandGroup>
                    ))
                ) : (
                    <CommandGroup>
                        {filteredOptions.map((option) => {
                            const isSelected = selectedValues.includes(option.value);
                            return (
                                <CommandItem
                                    key={option.value}
                                    onSelect={() => onToggleOption(option.value)}
                                    role="option"
                                    aria-selected={isSelected}
                                    aria-disabled={option.disabled}
                                    aria-label={`${option.label}${
                                        isSelected ? ", selected" : ", not selected"
                                    }${option.disabled ? ", disabled" : ""}`}
                                    className={cn(
                                        "cursor-pointer",
                                        option.disabled && "opacity-50 cursor-not-allowed"
                                    )}
                                    disabled={option.disabled}>
                                    <div
                                        className={cn(
                                            "mr-2 flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                                            isSelected
                                                ? "bg-primary text-primary-foreground"
                                                : "opacity-50 [&_svg]:invisible"
                                        )}
                                        aria-hidden="true">
                                        <CheckIcon className="h-4 w-4" />
                                    </div>
                                    {option.icon && React.isValidElement(option.icon) &&
                                        React.cloneElement(option.icon as React.ReactElement<{ className?: string; "aria-hidden"?: string; style?: React.CSSProperties }>, {
                                            className: "mr-2 h-4 w-4 text-muted-foreground",
                                            "aria-hidden": "true",
                                        })
                                    }
                                    <span>{option.label}</span>
                                </CommandItem>
                            );
                        })}
                    </CommandGroup>
                )}
                <CommandSeparator />
                <CommandGroup>
                    <div className="flex items-center justify-between">
                        {selectedValues.length > 0 && (
                            <>
                                <CommandItem
                                    onSelect={onClear}
                                    className="flex-1 justify-center cursor-pointer">
                                    Clear
                                </CommandItem>
                                <Separator
                                    orientation="vertical"
                                    className="flex min-h-6 h-full"
                                />
                            </>
                        )}
                        <CommandItem
                            onSelect={onClose}
                            className="flex-1 justify-center cursor-pointer max-w-full">
                            Close
                        </CommandItem>
                    </div>
                </CommandGroup>
            </CommandList>
        </Command>
    );
};

MultiSelectOptions.displayName = "MultiSelectOptions";


