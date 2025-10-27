"use client";

import { useState, useEffect } from "react";
import type { UniversityHistoryEntry, HistoryFilters } from "@/types/university-history";
import { getUniversityHistory } from "@/lib/actions/admin/university-history";
import { HistoryEntryCard } from "@/components/admin/universities/history/history-entry-card";
import { HistoryFilters as HistoryFiltersComponent } from "@/components/admin/universities/history/history-filters";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "react-hot-toast";

interface HistoryViewProps {
  universityId: string;
  initialFilters?: HistoryFilters;
}

export function HistoryView({ universityId, initialFilters = {} }: HistoryViewProps) {
  const [historyData, setHistoryData] = useState<UniversityHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<HistoryFilters>(initialFilters);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchHistory = async (page: number = 1) => {
    setLoading(true);
    try {
      const result = await getUniversityHistory(
        universityId,
        filters,
        (page - 1) * 20,
        20
      );
      setHistoryData(result.results);
      setTotalPages(result.totalPages);
      setCurrentPage(page);
    } catch (error) {
      console.error("Error fetching history:", error);
      toast.error("Failed to load history");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory(1);
  }, [filters]);

  const handleFiltersChange = (newFilters: HistoryFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
  };

  const handlePreviousPage = () => {
    if (currentPage > 1) {
      fetchHistory(currentPage - 1);
    }
  };

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      fetchHistory(currentPage + 1);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <HistoryFiltersComponent filters={filters} onFiltersChange={handleFiltersChange} />

      {/* History Timeline */}
      <div className="space-y-3">
        {loading ? (
          // Loading skeletons
          Array.from({ length: 5 }).map((_, idx) => (
            <Card key={idx} className="p-6">
              <div className="space-y-3">
                <Skeleton className="h-6 w-1/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </Card>
          ))
        ) : historyData.length === 0 ? (
          // Empty state
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No history found</p>
            <p className="text-gray-400 text-sm mt-2">
              {Object.keys(filters).length > 0
                ? "Try adjusting your filters"
                : "Start editing the university to see history"}
            </p>
          </div>
        ) : (
          // History entries
          <div className="space-y-3">
            {historyData.map((entry) => (
              <HistoryEntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </div>

      {/* Pagination */}
      {!loading && historyData.length > 0 && (
        <div className="flex items-center justify-between py-4">
          <div className="text-sm text-gray-500">
            Page {currentPage} of {totalPages}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreviousPage}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleNextPage}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

