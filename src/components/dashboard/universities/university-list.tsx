"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { UniversityCard } from "./university-card";
import { UniversityFilters } from "./university-filters";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { SlidersHorizontal, Loader2 } from "lucide-react";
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
}

export default function UniversityListWithComparison({
  universities,
  pagination,
  currentFilters,
}: UniversityListWithComparisonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  // Track compared universities
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );


  // Track sheet open state for mobile filters
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

  // Apply the comparison state to the university objects
  const universitiesWithCompareState = universities.map((university) => ({
    ...university,
    isCompared: comparedUniversities.includes(university.id),
  }));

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

  // Function to navigate with updated filters
  const navigateWithFilters = (newFilters: UniversityFilterParams) => {
    startTransition(() => {
      // Create a new URLSearchParams object
      const searchParams = new URLSearchParams();

      // Add each filter parameter if it has a value
      Object.entries(newFilters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") {
          searchParams.append(key, value.toString());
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
            <h2 className="text-lg sm:text-xl font-medium flex flex-wrap sm:flex-nowrap items-center">
              <span className="whitespace-nowrap">College List</span>
              {/* <Badge variant="secondary" className="ml-2 font-normal">
                {universities.length} of {pagination.totalCount}
              </Badge> */}
            </h2>

            <PaginationControls />

            {comparedUniversities.length > 0 && (
              <ComparisonButton
                universityIds={comparedUniversities}
                size="sm"
                className="gap-1 sm:gap-2 w-full sm:w-auto mt-1 sm:mt-0 text-xs sm:text-sm py-1 sm:py-2"
                disabled={
                  comparedUniversities.length > 3 ||
                  comparedUniversities.length === 1
                }
              />
            )}
          </div>
        </div>

        <ScrollArea className="flex-1 pr-4">
          <div className="relative">
            {/* Loading overlay for the list */}
            {isPending && (
              <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-40 flex items-center justify-center min-h-[400px] rounded-lg">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground font-medium">Loading universities...</p>
                </div>
              </div>
            )}
            
            <div className="grid gap-4 xl:grid-cols-2">
              {universitiesWithCompareState.map((university) => (
                <UniversityCard
                  key={university.id}
                  university={university}
                  onToggleCompare={handleToggleCompare}
                  compareCount={comparedUniversities.length}
                  showCompare={true}
                />
              ))}

              {universities.length === 0 && (
                <div className="rounded-lg border bg-card p-6 text-center">
                  <p className="text-muted-foreground">
                    No colleges match your filters.
                  </p>
                  <Button
                    variant="link"
                    onClick={() =>
                      handleFilterChange({
                        limit: pagination.limit,
                      })
                    }
                  >
                    Reset filters
                  </Button>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Desktop Filters - Independent Scroll */}
      <div className="hidden md:block">
        <div className="w-80 shrink-0 h-full">
          <ScrollArea className="h-full pr-4">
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
            <Button
              variant="outline"
              size="icon"
              className="fixed bottom-4 right-4 h-12 w-12 rounded-full shadow-lg z-[60]"
              onClick={() => setIsFilterSheetOpen(true)}
            >
              <SlidersHorizontal className="h-5 w-5" />
              <span className="sr-only">Filters</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:w-[400px] p-0">
            <ScrollArea className="h-full">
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
