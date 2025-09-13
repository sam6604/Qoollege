"use client";

import { useState, useEffect, useMemo } from "react";
import { ChevronDown, Loader2, University } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { fetchWithAuth } from "@/lib/api";
import { useDebounce } from "@/hooks/use-debounce";
import { tryCatch } from "@/lib/try-catch";
import type {
  TransformedUniversityWithRecommendations,
  ApiResponse,
} from "@/types/essay-genie";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

interface UniversityProgramSelectorProps {
  selectedUniversity: { id: string; name: string } | null;
  onUniversitySelect: (university: { id: string; name: string }) => void;
}

export default function UniversityProgramSelector({
  selectedUniversity,
  onUniversitySelect,
}: UniversityProgramSelectorProps) {
  const [openUniversity, setOpenUniversity] = useState(false);
  const [universities, setUniversities] = useState<
    TransformedUniversityWithRecommendations[]
  >([]);
  const [recommendedUniversities, setRecommendedUniversities] = useState<
    TransformedUniversityWithRecommendations[]
  >([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingUniversities, setIsLoadingUniversities] = useState(false);
  const session = useSession();


  const debouncedSearchQuery = useDebounce(searchQuery, 500);

  const userId = session.data?.user.sub;

  const { data: recommendationData, isLoading: isRecommendationDataLoading } =
    useQuery({
      queryKey: ["recommendationData", userId],
      queryFn: async () => {
        const response = await fetchWithAuth(
          `${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/admin/recommendation-per-user?user_id=${userId}`
        );

        if (!response.ok) {
          throw new Error("Essay Genie data fetch failed");
        }

        const result = await response.json();

        return result;
      },
      enabled: !!userId,
    });

  useEffect(() => {
    if (!recommendationData?.recommendations?.length) return;

    const recommendedUniversities: TransformedUniversityWithRecommendations[] =
      recommendationData.recommendations.map((rec: any) => ({
        id: rec.university_id,
        name: rec.university.name,
        state: rec.university.state,
      }));

    setRecommendedUniversities(recommendedUniversities);
  }, [recommendationData]);

  const fetchUniversities = async (search?: string) => {
    setIsLoadingUniversities(true);

    let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/grid?has_programs=true&skip=0&limit=50`;
    if (search && search.trim()) {
      url += `&university_name=${encodeURIComponent(search.trim())}`;
    }

    const { data, error } = await tryCatch(fetchWithAuth(url));

    if (error) {
      console.error("Failed to fetch colleges:", error);
      setIsLoadingUniversities(false);
      return;
    }

    const responseData: ApiResponse = await data.json();

    const transformedData: TransformedUniversityWithRecommendations[] =
      responseData.results.map((university) => ({
        id: university.id,
        name: university.name,
        state: university.state,
      }));

    setUniversities(transformedData);
    setIsLoadingUniversities(false);
  };

  useEffect(() => {
    fetchUniversities(debouncedSearchQuery);
  }, [debouncedSearchQuery]);


  const handleUniversitySelect = (university: { id: string; name: string }) => {
    onUniversitySelect(university);
    setOpenUniversity(false);
  };


  const recommendedIds = useMemo(
    () => new Set(recommendedUniversities.map((r) => r.id)),
    [recommendedUniversities]
  );

  return (
    <div className="grid gap-4 grid-cols-1">
      {/* University Selector */}
      <div className="space-y-2">
        <Popover open={openUniversity} onOpenChange={setOpenUniversity}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={openUniversity}
              className="w-full justify-between h-12 text-left font-normal border hover:border-ring focus:border-ring transition-colors rounded-sm"
            >
              <span className="truncate">
                {selectedUniversity
                  ? selectedUniversity.name
                  : "Select college..."}
              </span>
              <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0" align="start">
            <Command>
              <CommandInput
                placeholder="Search colleges..."
                value={searchQuery}
                onValueChange={setSearchQuery}
              />
              <CommandList>
                <CommandEmpty>
                  {isLoadingUniversities ||
                  isRecommendationDataLoading ||
                  debouncedSearchQuery ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-4 w-4 text-primary animate-spin mr-2" />
                      <span>Searching colleges...</span>
                    </div>
                  ) : (
                    "No colleges found."
                  )}
                </CommandEmpty>

                {recommendedUniversities.length > 0 && (
                  <CommandGroup heading="Recommended">
                    {recommendedUniversities.map((university) => (
                      <CommandItem
                        key={university.id}
                        value={university.name}
                        onSelect={() =>
                          handleUniversitySelect({
                            id: university.id,
                            name: university.name,
                          })
                        }
                      >
                        <div>
                          <div className="font-medium">{university.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {university.state}
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                <CommandGroup heading="All colleges">
                  {universities
                    .filter((uni) => !recommendedIds.has(uni.id))
                    .map((university) => (
                      <CommandItem
                        key={university.id}
                        value={university.name}
                        onSelect={() =>
                          handleUniversitySelect({
                            id: university.id,
                            name: university.name,
                          })
                        }
                      >
                        <div>
                          <div className="font-medium">{university.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {university.state}
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        
       
      </div>

    </div>
  );
}
