"use client";

import { useState, useTransition, useEffect, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UniversityCard } from "./university-card";
import { UniversityFilters, SCORE_LIMITS } from "./university-filters";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { SlidersHorizontal, Loader2, Search, Star } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import type {
  UniversityFilterResult,
  UniversityFilterParams,
} from "@/types/university";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ComparisonButton } from "./comparison-button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";
import {
  getSavedUniversityIds,
  toggleSaveUniversity,
} from "@/lib/actions/university/saved-universities";
import toast from "react-hot-toast";

interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  skip: number;
  limit: number;
}

interface UniversityListWithComparisonProps {
  universities: UniversityFilterResult[];
  pagination: PaginationInfo;
  currentFilters: UniversityFilterParams;
  hasStrictFilters?: boolean;
}

export default function UniversityListWithComparison({
  universities,
  pagination,
  currentFilters,
  hasStrictFilters = false,
}: UniversityListWithComparisonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Track compared universities
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );

  // Track saved universities
  const [savedUniversities, setSavedUniversities] = useState<string[]>([]);
  const [isLoadingSavedIds, setIsLoadingSavedIds] = useState(true);

  // Track sheet open state for mobile filters
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

  // Search state with debouncing
  const [searchValue, setSearchValue] = useState(
    currentFilters.name_search || ""
  );
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const searchSequenceRef = useRef(0); // Track search sequence to prevent race conditions
  const abortControllerRef = useRef<AbortController | undefined>(undefined);

  // Refs for search inputs to restore focus after navigation
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  // Track if user is currently typing to avoid restoring focus during typing
  const isTypingRef = useRef(false);

  // Fetch saved university IDs on mount
  useEffect(() => {
    const fetchSavedIds = async () => {
      setIsLoadingSavedIds(true);
      const result = await getSavedUniversityIds();
      if (result.success) {
        setSavedUniversities(
          (result as { success: true; data: string[] }).data
        );
      }
      setIsLoadingSavedIds(false);
    };

    fetchSavedIds();
  }, []);

  // Debounced search handler
  const handleSearchChange = (value: string) => {
    setSearchValue(value);
    setIsSearching(true);
    isTypingRef.current = true;

    // Abort previous search request
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    // Increment search sequence to invalidate previous searches
    searchSequenceRef.current += 1;
    const currentSearchSequence = searchSequenceRef.current;
    const trimmedValue = value.trim() || undefined;

    // Set new timeout for debouncing
    searchTimeoutRef.current = setTimeout(() => {
      // Only proceed if this is still the latest search
      if (currentSearchSequence === searchSequenceRef.current) {
        // pass abortControllerRef.current.signal to fetch/API calls
        navigateWithFilters({
          ...currentFilters,
          name_search: trimmedValue,
          skip: 0, // Reset to first page on search
        });
        setIsSearching(false);
        // Reset typing flag after debounce completes
        setTimeout(() => {
          isTypingRef.current = false;
        }, 100);
      }
    }, 800);
  };

  // Cleanup timeout and abort controller on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      abortControllerRef.current?.abort();
    };
  }, []);

  // Sync searchValue with currentFilters.name_search when it changes externally
  // (e.g., from URL navigation, back button, etc.)
  useEffect(() => {
    const externalValue = currentFilters.name_search || "";
    // Only sync if the user is not currently typing and values differ
    if (!isTypingRef.current && searchValue !== externalValue) {
      setSearchValue(externalValue);
    }
  }, [currentFilters.name_search]); // Only depend on currentFilters.name_search

  // Helper function to check if element is actually visible
  const isElementVisible = (element: HTMLInputElement | null): boolean => {
    if (!element) return false;

    // Check offsetParent (handles display: none, visibility: hidden, etc.)
    if (element.offsetParent === null) return false;

    // Check computed style
    const style = window.getComputedStyle(element);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.opacity === "0"
    ) {
      return false;
    }

    // Check if element has dimensions using getBoundingClientRect
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return false;
    }

    // Check if element intersects with viewport (more lenient than full containment)
    const viewportHeight =
      window.innerHeight || document.documentElement.clientHeight;
    const viewportWidth =
      window.innerWidth || document.documentElement.clientWidth;

    return (
      rect.top < viewportHeight &&
      rect.left < viewportWidth &&
      rect.bottom > 0 &&
      rect.right > 0
    );
  };

  // Restore focus to search input after navigation updates
  useEffect(() => {
    // Only restore focus if user is not currently typing
    if (!isTypingRef.current) {
      // Small delay to ensure DOM is ready after navigation
      const timeoutId = setTimeout(() => {
        // Check which input should be focused based on viewport and visibility
        const desktopInput = desktopSearchInputRef.current;
        const mobileInput = mobileSearchInputRef.current;

        // Desktop input: check if it's visible and should receive focus
        if (desktopInput && isElementVisible(desktopInput)) {
          desktopInput.focus();
        }
        // Mobile input: only focus if sheet is open and input is visible
        else if (
          mobileInput &&
          isFilterSheetOpen &&
          isElementVisible(mobileInput)
        ) {
          mobileInput.focus();
        }
      }, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [currentFilters.name_search, isFilterSheetOpen]);

  // Apply the comparison and saved state to the university objects
  const universitiesWithState = universities.map((university) => ({
    ...university,
    isCompared: comparedUniversities.includes(university.id),
    isSaved: savedUniversities.includes(university.id),
  }));

  // Break filter values into smaller memoized chunks for better performance
  // Group related filters to minimize re-computation
  const scoreFilters = useMemo(
    () => ({
      min_act_score: currentFilters.min_act_score,
      max_act_score: currentFilters.max_act_score,
      min_sat_score: currentFilters.min_sat_score,
      max_sat_score: currentFilters.max_sat_score,
      min_cgpa_score: currentFilters.min_cgpa_score,
      max_cgpa_score: currentFilters.max_cgpa_score,
    }),
    [
      currentFilters.min_act_score,
      currentFilters.max_act_score,
      currentFilters.min_sat_score,
      currentFilters.max_sat_score,
      currentFilters.min_cgpa_score,
      currentFilters.max_cgpa_score,
    ]
  );

  const rateFilters = useMemo(
    () => ({
      min_admission_rate: currentFilters.min_admission_rate,
      max_admission_rate: currentFilters.max_admission_rate,
      min_graduation_rate: currentFilters.min_graduation_rate,
      max_graduation_rate: currentFilters.max_graduation_rate,
    }),
    [
      currentFilters.min_admission_rate,
      currentFilters.max_admission_rate,
      currentFilters.min_graduation_rate,
      currentFilters.max_graduation_rate,
    ]
  );

  const demographicFilters = useMemo(
    () => ({
      min_student_population: currentFilters.min_student_population,
      max_student_population: currentFilters.max_student_population,
      ownership_type: currentFilters.ownership_type,
      state: currentFilters.state,
    }),
    [
      currentFilters.min_student_population,
      currentFilters.max_student_population,
      currentFilters.ownership_type,
      currentFilters.state,
    ]
  );

  // Check if any filters are active (excluding pagination and default values)
  const hasActiveFilters = useMemo(() => {
    return !!(
      searchValue ||
      // Score filters
      (scoreFilters.min_act_score !== undefined &&
        scoreFilters.min_act_score !== SCORE_LIMITS.ACT.MIN) ||
      (scoreFilters.max_act_score !== undefined &&
        scoreFilters.max_act_score !== SCORE_LIMITS.ACT.MAX) ||
      (scoreFilters.min_sat_score !== undefined &&
        scoreFilters.min_sat_score !== SCORE_LIMITS.SAT.MIN) ||
      (scoreFilters.max_sat_score !== undefined &&
        scoreFilters.max_sat_score !== SCORE_LIMITS.SAT.MAX) ||
      (scoreFilters.min_cgpa_score !== undefined &&
        scoreFilters.min_cgpa_score !== SCORE_LIMITS.CGPA.MIN) ||
      (scoreFilters.max_cgpa_score !== undefined &&
        scoreFilters.max_cgpa_score !== SCORE_LIMITS.CGPA.MAX) ||
      // Rate filters
      (rateFilters.min_admission_rate !== undefined &&
        rateFilters.min_admission_rate !== SCORE_LIMITS.ADMISSION_RATE.MIN) ||
      (rateFilters.max_admission_rate !== undefined &&
        rateFilters.max_admission_rate !== SCORE_LIMITS.ADMISSION_RATE.MAX) ||
      (rateFilters.min_graduation_rate !== undefined &&
        rateFilters.min_graduation_rate !== SCORE_LIMITS.GRADUATION_RATE.MIN) ||
      (rateFilters.max_graduation_rate !== undefined &&
        rateFilters.max_graduation_rate !== SCORE_LIMITS.GRADUATION_RATE.MAX) ||
      // Demographic filters
      (demographicFilters.min_student_population !== undefined &&
        demographicFilters.min_student_population !== 0) ||
      (demographicFilters.max_student_population !== undefined &&
        demographicFilters.max_student_population !== 99999) ||
      demographicFilters.ownership_type ||
      demographicFilters.state
    );
  }, [scoreFilters, rateFilters, demographicFilters, searchValue]);

  // Check if saved_only filter is active
  const isSavedOnlyActive = currentFilters.saved_only === true;

  const handleToggleCompare = (id: string) => {
    setComparedUniversities((prev) => {
      // If already in the list, remove it
      if (prev.includes(id)) {
        return prev.filter((uniId) => uniId !== id);
      }
      // If not in the list and we have less than 3, add it
      else if (prev.length < 3) {
        return [...prev, id];
      }
      // Otherwise, don't change the list (limit reached)
      return prev;
    });
  };

  // Handle save/unsave toggle
  const handleToggleSave = async (id: string) => {
    // Optimistically update UI
    const wasSaved = savedUniversities.includes(id);
    setSavedUniversities((prev) =>
      wasSaved ? prev.filter((uniId) => uniId !== id) : [...prev, id]
    );

    // Call server action
    const result = await toggleSaveUniversity(id);

    if (result.success) {
      const successResult = result as {
        success: true;
        isSaved: boolean;
        message: string;
      };
      toast.success(successResult.message || "Success");
    } else {
      // Revert optimistic update on error
      setSavedUniversities((prev) =>
        wasSaved ? [...prev, id] : prev.filter((uniId) => uniId !== id)
      );
      const errorResult = result as {
        success: false;
        error: string;
        isSaved: boolean;
      };
      toast.error(errorResult.error || "Failed to update saved status");
    }
  };

  // Function to navigate with updated filters
  const navigateWithFilters = (newFilters: UniversityFilterParams) => {
    startTransition(() => {
      // Create a new URLSearchParams object
      const searchParams = new URLSearchParams();

      // Add each filter parameter if it has a value, excluding limit, userId, and default values
      Object.entries(newFilters).forEach(([key, value]) => {
        if (key === "limit" || key === "userId") return; // Skip limit and userId parameters

        if (value !== undefined && value !== null && value !== "") {
          // Skip default values to keep URL clean
          const shouldSkip =
            (key === "min_act_score" && value === 0) ||
            (key === "max_act_score" && value === 36) ||
            (key === "min_admission_rate" && value === 0) ||
            (key === "max_admission_rate" && value === 100) ||
            (key === "min_sat_score" && value === 400) ||
            (key === "max_sat_score" && value === 1600) ||
            (key === "min_student_population" && value === 0) ||
            (key === "max_student_population" && value === 99999) ||
            (key === "min_graduation_rate" && value === 0) ||
            (key === "max_graduation_rate" && value === 100) ||
            (key === "min_cgpa_score" && value === 0) ||
            (key === "max_cgpa_score" && value === 4) ||
            (key === "saved_only" && value === false);

          if (!shouldSkip) {
            searchParams.append(key, value.toString());
          }
        }
      });

      // Navigate to the same page with updated query parameters
      router.push(`${pathname}?${searchParams.toString()}`);
    });
  };

  // Handle pagination
  const handlePageChange = (newPage: number) => {
    const skip = (newPage - 1) * pagination.limit;
    navigateWithFilters({
      ...currentFilters,
      skip,
    });
  };

  // Handle filter changes
  const handleFilterChange = (filters: UniversityFilterParams) => {
    // Reset pagination when filters change
    navigateWithFilters({
      ...filters,
      skip: 0,
    });
  };

  // Handle filter changes and close sheet on mobile
  const handleFilterChangeAndCloseSheet = (filters: UniversityFilterParams) => {
    // Apply filters
    handleFilterChange(filters);
    // Close the sheet
    setIsFilterSheetOpen(false);
  };

  // Toggle saved only filter
  const handleToggleSavedOnly = () => {
    navigateWithFilters({
      ...currentFilters,
      skip: 0,
      saved_only: !isSavedOnlyActive,
    });
  };

  const PaginationControls = () => {
    if (pagination.totalPages <= 1) return null;

    return (
      <div className="">
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (pagination.currentPage > 1) {
                    handlePageChange(pagination.currentPage - 1);
                  }
                }}
                className={
                  pagination.currentPage <= 1
                    ? "pointer-events-none opacity-50"
                    : ""
                }
              />
            </PaginationItem>

            {/* First page */}
            {pagination.currentPage > 2 && (
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(1);
                  }}
                >
                  1
                </PaginationLink>
              </PaginationItem>
            )}

            {/* Ellipsis if needed */}
            {pagination.currentPage > 3 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}

            {/* Previous page if not on first page */}
            {pagination.currentPage > 1 && (
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(pagination.currentPage - 1);
                  }}
                >
                  {pagination.currentPage - 1}
                </PaginationLink>
              </PaginationItem>
            )}

            {/* Current page */}
            <PaginationItem>
              <PaginationLink href="#" isActive>
                {pagination.currentPage}
              </PaginationLink>
            </PaginationItem>

            {/* Next page if not on last page */}
            {pagination.currentPage < pagination.totalPages && (
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(pagination.currentPage + 1);
                  }}
                >
                  {pagination.currentPage + 1}
                </PaginationLink>
              </PaginationItem>
            )}

            {/* Ellipsis if needed */}
            {pagination.currentPage < pagination.totalPages - 2 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}

            {/* Last page if not already shown */}
            {pagination.currentPage < pagination.totalPages - 1 && (
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(pagination.totalPages);
                  }}
                >
                  {pagination.totalPages}
                </PaginationLink>
              </PaginationItem>
            )}

            <PaginationItem>
              <PaginationNext
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (pagination.currentPage < pagination.totalPages) {
                    handlePageChange(pagination.currentPage + 1);
                  }
                }}
                className={
                  pagination.currentPage >= pagination.totalPages
                    ? "pointer-events-none opacity-50"
                    : ""
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    );
  };

  return (
    <div className="flex flex-col md:flex-row gap-8 max-h-[calc(100vh-6rem)] overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Sticky header section */}
        <div className="flex-shrink-0 bg-background pt-2 pb-2 mb-4 border-b-2 border-border/60">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-medium flex items-center">
                  <span className="whitespace-nowrap">College List</span>
                  <Badge variant="secondary" className="ml-2 font-normal">
                    {hasActiveFilters || isSavedOnlyActive ? (
                      <>
                        {universities.length} of {pagination.totalCount} results
                      </>
                    ) : (
                      <>
                        {universities.length} of {pagination.totalCount}{" "}
                        colleges
                      </>
                    )}
                  </Badge>
                </h2>
                <Button
                  variant={isSavedOnlyActive ? "default" : "outline"}
                  size="sm"
                  onClick={handleToggleSavedOnly}
                  className="gap-1.5"
                  disabled={isLoadingSavedIds}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      isSavedOnlyActive ? "fill-current" : ""
                    }`}
                  />
                  <span>
                    {isSavedOnlyActive ? "Showing favorites" : "Favorites"}{" "}
                    {!isLoadingSavedIds && `(${savedUniversities.length})`}
                  </span>
                </Button>
              </div>
            </div>

            <PaginationControls />

            {comparedUniversities.length > 0 && (
              <ComparisonButton
                universityIds={comparedUniversities}
                size="sm"
                className="gap-1 sm:gap-2 w-full sm:w-auto mt-1 sm:mt-0 text-xs sm:text-sm py-1 sm:py-2"
                disabled={
                  comparedUniversities.length < 2 ||
                  comparedUniversities.length > 3
                }
              />
            )}
          </div>
        </div>

        {/* Strict Filters Notification */}
        {hasStrictFilters && (
          <Alert className="mb-4 border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <AlertDescription className="text-blue-800 dark:text-blue-200 text-sm">
              You are only seeing universities that have the exact ranges. Some
              universities don't publish their requirements directly, so they
              may not show up. You may search for them directly.
            </AlertDescription>
          </Alert>
        )}

        <ScrollArea className="flex-1 pr-4">
          <div className="relative">
            {/* Loading overlay for the list */}
            {isPending && (
              <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-40 flex items-center justify-center min-h-[400px] rounded-lg">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground font-medium">
                    Loading universities...
                  </p>
                </div>
              </div>
            )}

            <div className="grid gap-4 xl:grid-cols-2">
              {universitiesWithState.map((university) => (
                <UniversityCard
                  key={university.id}
                  university={university}
                  onToggleCompare={handleToggleCompare}
                  compareCount={comparedUniversities.length}
                  showCompare={true}
                  onToggleSave={handleToggleSave}
                />
              ))}

              {universities.length === 0 && (
                <div className="col-span-full">
                  <div className="rounded-xl border-2 border-dashed border-border/60 bg-gradient-to-br from-card/50 to-muted/30 backdrop-blur-sm p-12 text-center">
                    <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-primary/10 to-secondary/10 flex items-center justify-center mb-6">
                      <Search className="h-7 w-7 text-muted-foreground" />
                    </div>
                    <h3 className="text-xl font-semibold text-foreground mb-3">
                      {hasActiveFilters
                        ? "No colleges match your filters"
                        : "No colleges found"}
                    </h3>
                    <p className="text-muted-foreground mb-6 max-w-md mx-auto leading-relaxed">
                      {hasActiveFilters
                        ? "We couldn't find any colleges that match your current search criteria. Try adjusting your filters or search terms to see more results."
                        : "No colleges are currently available. Please try again later or contact support if this issue persists."}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                      <Button
                        variant="outline"
                        onClick={() => handleFilterChange({})}
                        className="bg-background/50 hover:bg-background/80"
                      >
                        Clear All Filters
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => setIsFilterSheetOpen(true)}
                        className="sm:hidden bg-background/50 hover:bg-background/80"
                      >
                        Adjust Filters
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Desktop Filters - Independent Scroll */}
      <div className="hidden md:block">
        <div className="w-80 shrink-0 h-full flex flex-col">
          {/* Search Bar */}
          <div className="p-4 pb-2 border-b border-border/60">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground z-10" />
              <Input
                ref={desktopSearchInputRef}
                placeholder="Search colleges..."
                className="pl-10 pr-10 h-10 rounded-xl border-border/50 bg-background/50 backdrop-blur-sm focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                value={searchValue}
                onChange={(e) => handleSearchChange(e.target.value)}
                // disabled={isPending}
              />
              {isSearching && (
                <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-primary z-10" />
              )}
            </div>
          </div>

          {/* Filters */}
          <ScrollArea className="flex-1">
            <UniversityFilters
              currentFilters={currentFilters}
              onApplyFilters={handleFilterChange}
            />
          </ScrollArea>
        </div>
      </div>

      {/* Mobile Filters */}
      <div className="md:hidden">
        <Sheet open={isFilterSheetOpen} onOpenChange={setIsFilterSheetOpen}>
          <SheetTrigger asChild>
            <div className="fixed bottom-4 right-4 z-[60]">
              {hasActiveFilters && (
                <Badge
                  variant="outline"
                  className="border-primary/50 text-primary mb-1 block text-xs"
                >
                  🔍 Active
                </Badge>
              )}
              <Button
                variant="outline"
                size="icon"
                className="h-12 w-12 rounded-full shadow-lg"
                onClick={() => setIsFilterSheetOpen(true)}
              >
                <SlidersHorizontal className="h-5 w-5" />
                <span className="sr-only">
                  {hasActiveFilters ? "Active Filters" : "Filters"}
                </span>
              </Button>
            </div>
          </SheetTrigger>
          <SheetContent
            side="right"
            className="w-full sm:w-[400px] p-0 flex flex-col"
          >
            {/* Search Bar */}
            <div className="p-4 pb-3 border-b border-border/60">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  ref={mobileSearchInputRef}
                  placeholder="Search colleges..."
                  className="pl-10 pr-10 h-10 rounded-xl border-border/50 bg-background/50 backdrop-blur-sm focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all duration-200"
                  value={searchValue}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  // disabled={isPending}
                />
                {isSearching && (
                  <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-primary z-10" />
                )}
              </div>
            </div>

            {/* Filters */}
            <ScrollArea className="flex-1">
              <UniversityFilters
                currentFilters={currentFilters}
                onApplyFilters={handleFilterChangeAndCloseSheet}
              />
            </ScrollArea>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
