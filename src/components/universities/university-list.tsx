"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { MoveUpRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UniversityCard } from "../dashboard/universities/university-card";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import type { University } from "@/types/university";

interface UniversityListProps {
  universities: University[];
  total: number;
  currentPage: number;
  pageSize: number;
}

export function UniversityList({
  universities,
  total,
  currentPage,
  pageSize,
}: UniversityListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Track compared universities
  const [comparedUniversities, setComparedUniversities] = useState<string[]>(
    []
  );

  // Calculate total pages
  const totalPages = Math.ceil(total / pageSize);

  const handleToggleCompare = (id: string) => {
    setComparedUniversities((prev) => {
      // If already in the list, remove it
      if (prev.includes(id)) {
        return prev.filter((uniId) => uniId !== id);
      }
      // If not in the list and we have less than 2, add it
      else if (prev.length < 2) {
        return [...prev, id];
      }
      // Otherwise, don't change the list (limit reached)
      return prev;
    });
  };

  // Navigate to compare page when 2 universities are selected
  useEffect(() => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.prefetch(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  }, [comparedUniversities, router]);

  // Apply the comparison state to the university objects
  const universitiesWithCompareState = universities.map((university) => ({
    ...university,
    isCompared: comparedUniversities.includes(university.uuid),
  }));

  const handleCompareButtonClick = () => {
    if (comparedUniversities.length === 2) {
      const [uuid1, uuid2] = comparedUniversities;
      router.push(`/compare?uuid1=${uuid1}&uuid2=${uuid2}`);
    }
  };

  // Handle page change
  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", page.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Sticky header section */}
      <div className="sticky top-16 z-10 bg-background pt-2 pb-4 mb-4 border-b-2 border-gray-200/60">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-medium">
            Universities
            <span className="ml-2 text-sm text-muted-foreground">
              {total} results
            </span>
          </h2>

          <Button
            className="gap-2 rounded-full"
            disabled={comparedUniversities.length !== 2}
            onClick={handleCompareButtonClick}
          >
            Compare Selected ({comparedUniversities.length}/2)
            <MoveUpRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-4">
        {universitiesWithCompareState.length > 0 ? (
          universitiesWithCompareState.map((university) => (
            <UniversityCard
              key={university.uuid}
              university={university}
              onToggleCompare={handleToggleCompare}
              compareCount={comparedUniversities.length}
            />
          ))
        ) : (
          <div className="rounded-lg border bg-card p-6 text-center">
            <p className="text-muted-foreground">
              No universities match your filters.
            </p>
            <Button variant="link" onClick={() => router.push(pathname)}>
              Reset filters
            </Button>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination className="mt-8">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (currentPage > 1) {
                    handlePageChange(currentPage - 1);
                  }
                }}
                className={
                  currentPage <= 1 ? "pointer-events-none opacity-50" : ""
                }
              />
            </PaginationItem>

            {/* First page */}
            {currentPage > 3 && (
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
            {currentPage > 4 && (
              <PaginationItem>
                <span className="flex h-9 w-9 items-center justify-center">
                  ...
                </span>
              </PaginationItem>
            )}

            {/* Page numbers */}
            {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
              let pageNum: number;

              if (totalPages <= 5) {
                // If 5 or fewer pages, show all
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                // If near the start
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                // If near the end
                pageNum = totalPages - 4 + i;
              } else {
                // If in the middle
                pageNum = currentPage - 2 + i;
              }

              // Only render if the page number is valid
              if (pageNum > 0 && pageNum <= totalPages) {
                return (
                  <PaginationItem key={pageNum}>
                    <PaginationLink
                      href="#"
                      isActive={pageNum === currentPage}
                      onClick={(e) => {
                        e.preventDefault();
                        handlePageChange(pageNum);
                      }}
                    >
                      {pageNum}
                    </PaginationLink>
                  </PaginationItem>
                );
              }
              return null;
            })}

            {/* Ellipsis if needed */}
            {currentPage < totalPages - 3 && (
              <PaginationItem>
                <span className="flex h-9 w-9 items-center justify-center">
                  ...
                </span>
              </PaginationItem>
            )}

            {/* Last page */}
            {currentPage < totalPages - 2 && (
              <PaginationItem>
                <PaginationLink
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    handlePageChange(totalPages);
                  }}
                >
                  {totalPages}
                </PaginationLink>
              </PaginationItem>
            )}

            <PaginationItem>
              <PaginationNext
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  if (currentPage < totalPages) {
                    handlePageChange(currentPage + 1);
                  }
                }}
                className={
                  currentPage >= totalPages
                    ? "pointer-events-none opacity-50"
                    : ""
                }
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}

      {/* Mobile Filters - Using Sheet component */}
      <div className="md:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="fixed bottom-4 right-4 h-12 w-12 rounded-full shadow-lg z-50"
            >
              <SlidersHorizontal className="h-5 w-5" />
              <span className="sr-only">Filters</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:w-[400px] p-0">
            {/* We'll need to pass the filters component here */}
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
