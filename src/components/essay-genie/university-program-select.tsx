"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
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
import type { TransformedUniversity, ApiResponse } from "@/types/essay-genie";
import toast from "react-hot-toast";
import { useQueries, useQuery } from "@tanstack/react-query";
import { RecommendationResponse } from "@/types/recommendation";
import { useSession } from "next-auth/react";

interface UniversityProgramSelectorProps {
  selectedUniversity: { id: string; name: string } | null;
  selectedProgram: { id: string; name: string; designation: string } | null;
  onUniversitySelect: (university: { id: string; name: string }) => void;
  onProgramSelect: (program: {
    id: string;
    name: string;
    designation: string;
  }) => void;
}

export default function UniversityProgramSelector({
  selectedUniversity,
  selectedProgram,
  onUniversitySelect,
  onProgramSelect,
}: UniversityProgramSelectorProps) {
  const [openUniversity, setOpenUniversity] = useState(false);
  const [openProgram, setOpenProgram] = useState(false);
  const [universities, setUniversities] = useState<TransformedUniversity[]>([]);
  const [recommendedUniversities, setRecommendedUniversities] = useState<TransformedUniversity[]>([])
  const [programs, setPrograms] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoadingUniversities, setIsLoadingUniversities] = useState(false);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState(false);
  const session = useSession()

  const LEVEL_DESIGNATION_MAPPING = useMemo(() => ({
    1: "Undergraduate Certificate or Diploma",
    2: "Associate's Degree",
    3: "Bachelor's Degree",
    4: "Post-baccalaureate Certificate",
    5: "Master's Degree",
    6: "Doctoral Degree",
    7: "First Professional Degree",
    8: "Graduate/Professional Certificate",
  }), []);

  const debouncedSearchQuery = useDebounce(searchQuery, 500);

  const userId = session.data?.user.sub

  const { data: recommendationData, isLoading: isRecommendationDataLoading } = useQuery({
    queryKey: ["recommendationData", userId],
    queryFn: async () => {
      const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/recommendations/admin/recommendation-per-user?user_id=${userId}`);

      if (!response.ok) {
        throw new Error("Essay Genie data fetch failed");
      }

      const result = await response.json();

      return result;
    },
    enabled: !!userId
  })

  useEffect(() => {
    if (!recommendationData?.recommendations?.length) return;

    const recommendedUniversities: TransformedUniversity[] =
      recommendationData.recommendations.map((rec: any) => (
        {
          id: rec.university_id,
          name: rec.university.name,
          state: rec.university.state,
          status: "", // optional, for tagging
          created_at: "",
          updated_at: "",
          contact: { phone: "", email: "" },
          created_by: "",
          assigned_to: "",
        }));

    console.log(recommendationData.recommendations.map((rec: any) => console.log(rec  )))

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
      toast.error("Failed to load colleges");
      setIsLoadingUniversities(false);
      return;
    }

    const responseData: ApiResponse = await data.json();


    const transformedData: TransformedUniversity[] = responseData.results.map(
      (university) => ({
        id: university.id,
        name: university.name,
        state: university.state,
        contact: {
          phone: university.contact_phone,
          email: university.contact_email,
        },
        created_at: university.created_at,
        updated_at: university.updated_at,
        status: university.status ? university.status.toLowerCase() : "draft",
        created_by: university.created_by,
        assigned_to: university.assigned_to,
      })
    );

    setUniversities(transformedData);
    setIsLoadingUniversities(false);
  };
  const fetchPrograms = useCallback(async (universityId: string) => {
    setPrograms([])
    setIsLoadingPrograms(true);

    const { data, error } = await tryCatch(
      fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`
      )
    );

    if (error) {
      console.error("Failed to fetch programs:", error);
      toast.error("Failed to load programs");
      setIsLoadingPrograms(false);
      return;
    }

    const result = await data.json();

    const mappedPrograms = (result.programs || []).map((program: any) => ({
      ...program,
      designation:
        program.designation?.trim() ||
        LEVEL_DESIGNATION_MAPPING[program.level as keyof typeof LEVEL_DESIGNATION_MAPPING] ||
        "",
    }));

    setPrograms(mappedPrograms);
    setIsLoadingPrograms(false);
  }, [LEVEL_DESIGNATION_MAPPING]);

  useEffect(() => {
    fetchUniversities(debouncedSearchQuery);
  }, [debouncedSearchQuery]);


  useEffect(() => {
    if (selectedUniversity) {
      fetchPrograms(selectedUniversity.id);
      onProgramSelect({ id: "", name: "", designation: "" }); // Reset program selection
    }
  }, [selectedUniversity, onProgramSelect, fetchPrograms]);

  const handleUniversitySelect = (university: { id: string; name: string }) => {
    onUniversitySelect(university);
    setOpenUniversity(false);
  };

  const handleProgramSelect = (program: {
    id: string;
    name: string;
    designation: string;
  }) => {
    onProgramSelect(program);
    setOpenProgram(false);
  };

  const recommendedIds = useMemo(
    () => new Set(recommendedUniversities.map((r) => r.id)),
    [recommendedUniversities]
  );

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {/* University Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">College</label>
        <Popover open={openUniversity} onOpenChange={setOpenUniversity}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={openUniversity}
              className="w-full justify-between h-12 text-left font-normal border-2 hover:border-blue-300 focus:border-blue-500 transition-colors"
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
                  {isLoadingUniversities || isRecommendationDataLoading || debouncedSearchQuery ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-4 w-4 text-primary animate-spin mr-2" />
                      <span>Searching colleges...</span>
                    </div>
                  ) : (
                    "No colleges found."
                  )}
                </CommandEmpty>

                <CommandGroup heading="Recommended">
                  {recommendedUniversities
                    .map((university) => (
                      <CommandItem
                        key={university.id}
                        value={university.name}
                        onSelect={() => {
                          handleUniversitySelect({
                            id: university.id,
                            name: university.name,
                          });
                        }}
                      >
                        <div>
                          <div className="font-medium">{university.name}</div>
                          <div className="text-sm text-gray-500">{university.state}</div>
                        </div>
                      </CommandItem>
                    ))}
                </CommandGroup>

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
                          <div className="text-sm text-gray-500">{university.state}</div>
                        </div>
                      </CommandItem>
                    ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* Program Selector */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">Program</label>
        <Popover open={openProgram} onOpenChange={setOpenProgram}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={openProgram}
              disabled={!selectedUniversity}
              className="w-full justify-between h-12 text-left font-normal border-2 hover:border-blue-300 focus:border-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="truncate">
                {selectedProgram && selectedProgram.name
                  ? selectedProgram.designation
                    ? `${selectedProgram.name} (${selectedProgram.designation})`
                    : selectedProgram.name
                  : "Select program..."}
              </span>
              <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0" align="start">
            <Command>
              <CommandInput placeholder="Search programs..." />
              <CommandList>
                <CommandEmpty>
                  {isLoadingPrograms ? (
                    <div className="flex items-center justify-center gap-2 py-4">
                      <Loader2 className="h-4 w-4 text-primary animate-spin mr-2" />
                      <span>Loading programs...</span>
                    </div>
                  ) : (
                    "No programs found."
                  )}
                </CommandEmpty>
                <CommandGroup>
                  {programs
                    .filter(
                      (program) =>
                        program.id !== undefined && program.id !== null
                    )
                    .map((program, idx) => (
                      <CommandItem
                        key={`${program.id}-${idx}`}
                        value={`${program.title} (${program.designation})`}
                        onSelect={() =>
                          handleProgramSelect({
                            id: program.id,
                            name: program.title,
                            designation: program.designation,
                          })
                        }
                        className="cursor-pointer"
                      >
                        <div>
                          <div className="font-medium">{program.title}</div>
                          <div className="text-sm text-gray-500">
                            {program.designation}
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
