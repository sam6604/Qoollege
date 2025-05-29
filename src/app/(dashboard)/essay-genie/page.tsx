"use client"

import { useEffect, useState } from "react"
import { Loader2, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import { fetchWithAuth } from "@/lib/api"
import { useDebounce } from "@/hooks/use-debounce"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import TermsAndConditions from "@/components/essay-genie/terms&conditions"
import Loader from "@/components/ui/loader"
import { ApiResponse, TransformedUniversity, UniversityProgramStats } from "@/types/essay-genie"
import { ColumnDef } from "@tanstack/react-table";
import toast from "react-hot-toast";
import EssayGenieDashboardTable from "@/components/essay-genie/essay-genie-dashboard"

export default function EssayGenie() {
    const [selectedUniversity, setSelectedUniversity] = useState<{ id: string; name: string } | null>(null)
    const [selectedProgram, setSelectedProgram] = useState<{ id: string; name: string; designation: string } | null>(null)
    const [openUniversity, setOpenUniversity] = useState(false)
    const [openProgram, setOpenProgram] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [universities, setUniversities] = useState<TransformedUniversity[]>([])
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearchQuery = useDebounce(searchQuery, 500); // 500ms debounce
    const [programs, setPrograms] = useState<any[]>([]); // Adjust type as needed
    const [universityProgramStats, setUniversityProgramStats] = useState<UniversityProgramStats[]>([]);
    const router = useRouter()

    const fetchUniversities = async (
        search?: string
    ) => {
        setError(null);

        try {
            let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/grid?skip=0&limit=50`;

            // Add search parameter if it exists
            if (search && search.trim()) {
                url += `&university_name=${encodeURIComponent(search.trim())}`;
            }

            const response = await fetchWithAuth(url);

            if (!response.ok) {
                throw new Error(`Error fetching universities: ${response.status}`);
            }

            // Parse the response data with the new structure
            const responseData: ApiResponse = await response.json();
            const { results } = responseData;

            // Transform the data to match your table structure
            const transformedData: TransformedUniversity[] = results.map(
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

        } catch (err) {
            console.error("Failed to fetch universities:", err);
            setError(
                err instanceof Error ? err.message : "An unknown error occurred"
            );
            toast.error("Failed to fetch universities. Please try again later.");
        }
    };

    const fetchPrograms = async (universityId: any) => {
        setError(null);
        try {
            const response = await fetchWithAuth(
                `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/${universityId}`
            );

            if (!response.ok) {
                throw new Error(`Error fetching programs: ${response.status}`);
            }

            const data = await response.json();
            // Process the data as needed
            setPrograms(data.programs || []); // Adjust based on your API response structure
        } catch (err) {
            console.error("Failed to fetch programs:", err);
            setError(
                err instanceof Error ? err.message : "An unknown error occurred"
            );
        }
    }

    useEffect(() => {
        fetchUniversities(debouncedSearchQuery);
    }, [debouncedSearchQuery]);

    useEffect(() => {
        if (selectedUniversity) {
            fetchPrograms(selectedUniversity.id);
        }
    }, [selectedUniversity]);

    const handleUniversitySelect = (university: { id: string; name: string }) => {
        setSelectedUniversity(university)
        setSelectedProgram(null)
        setOpenUniversity(false)
    }

    const handleProgramSelect = (program: { id: string; name: string; designation: string }) => {
        setSelectedProgram(program)
        setOpenProgram(false)
    }

    const handleStart = async () => {
        if (!selectedUniversity || !selectedProgram) return;

        setIsLoading(true);
        setError(null);

        try {
            router.replace(`/essay-genie/${selectedUniversity.id}/${selectedProgram.id}`)
        } catch (err) {
            console.error('Error starting essay generation:', err);
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    const columns: ColumnDef<UniversityProgramStats, any>[] = [
        {
            accessorKey: "university_name",
            header: "University Name",
            cell: ({ row }) => {
                const { university_name } = row.original;

                return (
                    <div onClick={() => router.push(`/essay-genie/${row.original.university_id}/${row.original.program_id}`)} title={row.original.university_name} className="font-medium cursor-pointer truncate max-w-[200px]">
                        {university_name}
                    </div>
                );
            }
        },
        {
            accessorKey: "program_name",
            header: "Program",
            accessorFn: (row) => row.program_name,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[200px]"
                    title={row.original.program_name}
                >
                    {row.original.program_name}
                </div>
            ),
        },
        {
            accessorKey: "total_piq_submissions",
            header: "PIQs Submitted",
            accessorFn: (row) => row.total_piq_submissions,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={row.original.total_piq_submissions.toString()}
                >
                    {row.original.total_piq_submissions.toString() || "0"}
                </div>
            ),
        },
        {
            accessorKey: "total_ucqs_generated",
            header: "UCQs Generated",
            accessorFn: (row) => row.total_ucqs_generated,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={row.original.total_ucqs_generated.toString()}
                >
                    {row.original.total_ucqs_generated.toString() || "0"}
                </div>
            ),
        },
        {
            accessorKey: "total_ucqs_answered",
            header: "UCQs Answered",
            accessorFn: (row) => row.total_ucqs_answered,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={row.original.total_ucqs_answered.toString()}
                >
                    {row.original.total_ucqs_answered.toString() || "0"}
                </div>
            ),
        },
    ];

    const fetchUniversityProgramStats = async () => {
        setIsLoading(true);
        try {
            const response = await fetchWithAuth(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/essay_genie/overview`, {
                method: 'GET',
            })
            const result = await response.json();
            
            if (!response.ok) {
                console.log("Error fetching university program stats:", result);
                return;
            }

            setUniversityProgramStats(result);
            setIsLoading(false);

            toast.success(<span className="text-sm">University program stats fetched successfully</span>);
        } catch (error) {
            console.error("Error fetching university program stats:", error);
            toast.error(<span className="text-sm">An error occurred while fetching university program stats</span>);
            setIsLoading(false);
        } finally {
            setIsLoading(false);
        }
    }

    useEffect(() => {
        fetchUniversityProgramStats();
    }, [])

    if (typeof window !== 'undefined') {
        if (!localStorage.getItem("essay_genie_terms_acceptance")) {
            return <TermsAndConditions />;
        }
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <span className="ml-2 text-gray-600">Loading...</span>
            </div>
        );
    }

    return (
        <Card>
            <CardContent>
                <main className="container mx-auto py-10">
                    <div className="flex flex-col items-center justify-center md:flex-row md:space-x-4">
                        {/* University Dropdown */}
                        <div className="mb-4 w-full md:mb-0 md:w-2/3">
                            <Popover open={openUniversity} onOpenChange={(open) => {
                                setOpenUniversity(open);
                                if (!open && !selectedUniversity) setSearchQuery("");
                            }}>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        role="combobox"
                                        aria-expanded={openUniversity}
                                        className="w-full justify-between"
                                    >
                                        <span className="truncate max-w-[25rem]">
                                            {selectedUniversity ? selectedUniversity.name : "University"}
                                        </span>
                                        <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>

                                <PopoverContent className="w-full p-0">
                                    <Command>
                                        <CommandInput
                                            placeholder="Search university..."
                                            value={searchQuery}
                                            onValueChange={(val) => setSearchQuery(val)}
                                        />
                                        <CommandList>
                                            <CommandEmpty className="w-full p-3">
                                                <div className="flex gap-2">
                                                    <span>Loading Universities</span>
                                                    <Loader className="size-4" />
                                                </div>
                                            </CommandEmpty>
                                            <CommandGroup>
                                                {universities.map((university) => (
                                                    <CommandItem
                                                        key={university.id}
                                                        value={university.name}
                                                        onSelect={() => {
                                                            handleUniversitySelect({ id: university.id, name: university.name });
                                                        }}
                                                    >
                                                        {university.name}
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                        </div>

                        {/* Program Dropdown */}
                        <div className="mb-4 w-full md:mb-0 md:w-2/3">
                            <Popover open={openProgram} onOpenChange={setOpenProgram}>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        role="combobox"
                                        aria-expanded={openProgram}
                                        className={cn(
                                            "w-full justify-between",
                                            !selectedUniversity && "cursor-not-allowed opacity-50",
                                        )}
                                        disabled={!selectedUniversity}
                                    >
                                        <span className="truncate max-w-[25rem]">
                                            {selectedProgram
                                                ? `${selectedProgram.name} (${selectedProgram.designation})`
                                                : "Program"}
                                        </span>
                                        <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-full p-0">
                                    <Command>
                                        <CommandInput placeholder="Search program..." />
                                        <CommandList>
                                            <CommandEmpty className="w-full p-3">
                                                <div className="flex gap-2">
                                                    <span>Loading Programs</span>
                                                    <Loader className="size-4" />
                                                </div>
                                            </CommandEmpty>
                                            <CommandGroup>
                                                {programs
                                                    .filter(program => program.id !== undefined && program.id !== null)
                                                    .map((program, idx) => (
                                                        <CommandItem
                                                            key={`${program.id}-${idx}`}
                                                            value={String(program.id)}
                                                            onSelect={() =>
                                                                handleProgramSelect({
                                                                    id: program.id,
                                                                    name: program.title,
                                                                    designation: program.designation,
                                                                })
                                                            }
                                                        >
                                                            {program.title} ({program.designation})
                                                        </CommandItem>
                                                    ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>
                        </div>

                        {/* Start Button */}
                        <div className="w-full md:w-1/3">
                            <Button
                                className="w-full"
                                disabled={!selectedUniversity || !selectedProgram || isLoading}
                                onClick={handleStart}
                            >
                                {isLoading ? (
                                    <div className="flex items-center gap-2">
                                        <span>Starting</span>
                                        <Loader className="size-4" />
                                    </div>
                                ) : (
                                    'Start'
                                )}
                            </Button>
                        </div>
                    </div>
                </main>
                <div className="space-y-4 border-t border-gray-200 pt-5">
                    <EssayGenieDashboardTable
                        columns={columns}
                        data={universityProgramStats}
                    />
                </div>
            </CardContent>
        </Card>
    )
}
