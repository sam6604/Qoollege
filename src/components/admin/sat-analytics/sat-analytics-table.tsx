'use client'

import { Button } from "@/components/ui/button";
import { QuestionItem, SATAnalyticsFilters } from "@/types/sat-analytics";
import { usePathname, useRouter } from "next/navigation";
import { useState, useMemo, useCallback, useEffect } from "react"
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getPaginationRowModel,
    flexRender,
    createColumnHelper,
    type ColumnDef,
    type SortingState,
} from "@tanstack/react-table"
import { ChevronDown, ChevronUp, Search, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { useDebounce } from "@/hooks/use-debounce";
interface SATAnalyticsTableProps {
    questionsData: QuestionItem[];
    currentFilters: SATAnalyticsFilters;
    totalCount: number;
    // onDeleteQuestion: (questionId: string) => Promise<void>; // New prop for delete function
}

const columnHelper = createColumnHelper<QuestionItem>()

export default function SATAnalyticsTable({
    questionsData,
    currentFilters,
    totalCount,
}: SATAnalyticsTableProps) {
    const router = useRouter();
    const pathname = usePathname();
    const [sorting, setSorting] = useState<SortingState>([])
    const session = useSession()

    const pageSize = 10
    const totalPages = Math.ceil(totalCount / pageSize);
    const currentPage = Math.floor((currentFilters.skip || 0) / pageSize) + 1;

    // Individual state variables for each filter - initialize from currentFilters
    const [testType, setTestType] = useState<string>(currentFilters.test_type || "")
    const [subject, setSubject] = useState<string>(currentFilters.subject || "")
    const [category, setCategory] = useState<string>(currentFilters.category || "")
    const [difficulty, setDifficulty] = useState<string>(currentFilters.difficulty || "")
    const [status, setStatus] = useState<string>(currentFilters.status || "")
    const [needsCal, setNeedsCal] = useState<string>(
        currentFilters.needs_cal !== undefined && currentFilters.needs_cal !== null ? currentFilters.needs_cal.toString() : "",
    )
    const [questionSearch, setQuestionSearch] = useState(currentFilters.search || "")

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [questionToDelete, setQuestionToDelete] = useState<{ id: string; text: string } | null>(null);

    const debouncedSearchQuery = useDebounce(questionSearch, 500);

    const handleConfirmDelete = async () => {
        if (questionToDelete) {
            await handleDeleteQuestion(questionToDelete.id);
            setQuestionToDelete(null);
            setIsDialogOpen(false);
        }
    };

    const filterOptions = {
        test_type: [
            { value: "sat", label: "SAT" },
            { value: "act", label: "ACT" },
            { value: "psat", label: "PSAT" },
        ],
        subject: [
            { value: "math", label: "Maths" },
            { value: "ebrw", label: "EBRW" },
        ],
        category: [
            { value: "Craft and Structure", label: "Craft and Structure" },
            { value: "Information and Ideas", label: "Information and Ideas" },
            { value: "Standard English Conventions", label: "Standard English Conventions" },
            { value: "Expression of Ideas", label: "Expression of Ideas" },
            { value: "Algebra", label: "Algebra" },
            { value: "Advanced Math", label: "Advanced Math" },
            { value: "Problem Solving and Data Analysis", label: "Problem Solving and Data Analysis" },
            { value: "Geometry and Trigonometry", label: "Geometry and Trigonometry" },
        ],
        difficulty: [
            { value: "easy", label: "Easy" },
            { value: "medium", label: "Medium" },
            { value: "hard", label: "Hard" },
        ],
        status: [
            { value: "published", label: "Published" },
            { value: "draft", label: "Draft" },
        ],
        needs_cal: [
            { value: "true", label: "True" },
            { value: "false", label: "False" },
        ],
    }

    const handlePageChange = (newPage: number) => {
        const newSkip = (newPage - 1) * pageSize;
        navigateWithFilters({
            ...currentFilters,
            skip: newSkip,
            limit: pageSize,
        });
    };

    const navigateWithFilters = useCallback( (newFilters: SATAnalyticsFilters) => {
        const searchParams = new URLSearchParams();

        // Add each filter parameter if it has a value
        Object.entries(newFilters).forEach(([key, value]) => {
            if (value !== undefined && value !== null && value !== "") {
                searchParams.append(key, value.toString());
            }
        });


        // Navigate to the same page with updated query parameters
        router.push(`${pathname}?${searchParams.toString()}`);
    }, [pathname, router]);

    // Handle filter changes and navigate
    const handleFilterChange = (filterType: string, value: string) => {
        const newFilters: SATAnalyticsFilters = {
            ...currentFilters,
            skip: 0, // Reset pagination
        }

        // Update the specific filter
        switch (filterType) {
            case "test_type":
                newFilters.test_type = value === "" ? undefined : value
                setTestType(value)
                break
            case "subject":
                newFilters.subject = value === "" ? undefined : value
                if (value === "math" || value === "ebrw") {
                    newFilters.category = undefined;
                    setCategory("");
                }
                setSubject(value)
                break
            case "category":
                newFilters.category = value === "" ? undefined : value
                setCategory(value)
                break
            case "difficulty":
                newFilters.difficulty = value === "" ? undefined : value
                setDifficulty(value)
                break
            case "status":
                newFilters.status = value === "" ? undefined : value
                setStatus(value)
                break
            case "needs_cal":
                newFilters.needs_cal = value === "" ? undefined : value === "true";
                setNeedsCal(value);
                break;
        }

        navigateWithFilters(newFilters)
    }

    const renderCategoryOptions = () => {
        if (!subject) {
            // Show all categories if no subject is selected
            return filterOptions.category;
        } else if (subject === "ebrw") {
            // Show specific categories for EBRW
            return filterOptions.category.slice(0, 4); // Categories from line 73 to 76

        } else if (subject === "math") {
            // Show specific categories for Math
            return filterOptions.category.slice(4, 8); // Categories from line 77 to 80
        }
        return [];
    };

    const getFilterDisplayText = (filterType: string) => {
        switch (filterType) {
            case "test_type":
                return "Test Type";
            case "subject":
                return "Subject";
            case "category":
                return "Category";
            case "difficulty":
                return "Difficulty";
            case "status":
                return "Status";
            case "needs_cal":
                return "Needs Cal";
            default:
                return filterType.charAt(0).toUpperCase() + filterType.slice(1).replace("_", " ");
        }
    };

    const getCurrentFilterValue = (filterType: string) => {
        switch (filterType) {
            case "test_type":
                return testType
            case "subject":
                return subject
            case "category":
                return category
            case "difficulty":
                return difficulty
            case "status":
                return status
            case "needs_cal":
                return needsCal
            default:
                return ""
        }
    }

    const clearFilter = (filterType: string) => {
        handleFilterChange(filterType, "")
    }

    const renderFilterPopover = (filterType: string, options: { value: string; label: string }[]) => {
        const currentValue = getCurrentFilterValue(filterType)
        const hasActiveFilter = currentValue !== ""

        return (
            <Popover key={filterType}>
                <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 gap-1 bg-transparent">
                        {getFilterDisplayText(filterType)}
                        {hasActiveFilter && (
                            <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                                1
                            </span>
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent className={`${filterType === "category" ? "w-64" : "w-56"} p-0`} align="start">
                    {filterType === "category" ? (
                        <div className="max-h-[200px] overflow-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                            <RadioGroup
                                value={currentValue}
                                onValueChange={(value) => handleFilterChange(filterType, value)}
                                className="p-2 space-y-2"
                            >
                                {options.map((option) => (
                                    <div
                                        key={option.value}
                                        className="flex items-center space-x-2 px-2 py-1 rounded-md hover:bg-muted transition"
                                    >
                                        <RadioGroupItem value={option.value} id={`${filterType}-${option.value}`} />
                                        <label htmlFor={`${filterType}-${option.value}`} className="text-sm cursor-pointer">
                                            {option.label}
                                        </label>
                                    </div>
                                ))}
                            </RadioGroup>
                        </div>
                    ) : (
                        <div className="max-h-[200px] overflow-auto">
                            <RadioGroup
                                value={currentValue}
                                onValueChange={(value) => handleFilterChange(filterType, value)}
                                className="p-2 space-y-2"
                            >
                                {options.map((option) => (
                                    <div key={option.value} className="flex items-center space-x-2">
                                        <RadioGroupItem value={option.value} id={`${filterType}-${option.value}`} />
                                        <label htmlFor={`${filterType}-${option.value}`} className="text-sm cursor-pointer">
                                            {option.label}
                                        </label>
                                    </div>
                                ))}
                            </RadioGroup>
                        </div>
                    )}
                    {hasActiveFilter && (
                        <div className="p-2 border-t">
                            <Button variant="ghost" size="sm" className="w-full text-xs h-8" onClick={() => clearFilter(filterType)}>
                                Clear filters
                            </Button>
                        </div>
                    )}
                </PopoverContent>
            </Popover>
        )
    }

    const handleDeleteQuestion = async (questionId: string) => {
        if (!questionId || !session.data?.backendToken) {
            return;
        }

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/questions/${questionId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${session.data.backendToken}`,
                    },
                }
            )

            if (!response.ok) {
                throw new Error("Failed to delete question")
            }

            const data = await response.json()
            toast.success("Question deleted successfully")
            router.refresh()

        } catch (error) {
            console.error("Error deleting question:", error)
        }
    }

    const handleViewQuestion = useCallback((questionId: string) => {
        router.push(`/admin/analytics-dashboard/${questionId}`)
    }, [router])

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value
        setQuestionSearch(value)
    };

    useEffect(() => {
        const newFilters: SATAnalyticsFilters = {
            ...currentFilters,
            skip: 0,
            search: debouncedSearchQuery === "" ? undefined : debouncedSearchQuery,
          };
          navigateWithFilters(newFilters);
    }, [debouncedSearchQuery, currentFilters, navigateWithFilters]);

    const columns = useMemo<ColumnDef<QuestionItem, any>[]>(
        () => [
            columnHelper.accessor("content.question_text", {
                id: "question",
                header: "Question Text",
                cell: ({ getValue, row }) => (
                    <div className="max-w-md" onClick={() => handleViewQuestion(row.original.id)}>
                        <p className="text-sm font-medium line-clamp-2 cursor-pointer">{getValue()}</p>
                    </div>
                ),
            }),
            columnHelper.accessor("test_type", {
                header: "Test Type",
                cell: ({ getValue }) => (
                    <Badge variant="outline" className="text-xs">
                        {getValue().toUpperCase()}
                    </Badge>
                ),
            }),
            columnHelper.accessor("subject", {
                header: "Subject",
                cell: ({ getValue }) => (
                    <Badge variant="secondary" className="text-xs">
                        {getValue().toUpperCase()}
                    </Badge>
                ),
            }),
            columnHelper.accessor("category", {
                header: "Category",
                cell: ({ getValue }) => <span className="text-sm">{getValue()}</span>,
            }),
            columnHelper.accessor("difficulty", {
                header: "Difficulty",
                cell: ({ getValue }) => {
                    const difficulty = getValue()
                    const colors = {
                        easy: "bg-green-100 text-green-800 hover:bg-green-200",
                        medium: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
                        hard: "bg-red-100 text-red-800 hover:bg-red-200",
                    }
                    return (
                        <Badge className={`text-xs ${colors[difficulty as keyof typeof colors]}`}>
                            {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
                        </Badge>
                    )
                },
            }),
            columnHelper.accessor("status", {
                header: "Status",
                cell: ({ getValue }) => {
                    const status = getValue()
                    const colors = {
                        published: "bg-green-100 text-green-800 hover:bg-green-200",
                        draft: "bg-gray-100 text-gray-800 hover:bg-gray-200",
                    }
                    return (
                        <Badge className={`text-xs ${colors[status as keyof typeof colors]}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>
                    )
                },
            }),
            columnHelper.accessor("needs_cal", {
                header: "Needs Cal",
                cell: ({ getValue }) => (
                    <Badge variant={getValue() ? "default" : "outline"} className="text-xs">
                        {getValue() ? "True" : "False"}
                    </Badge>
                ),
            }),
            columnHelper.display({
                id: "delete",
                header: "Delete",
                cell: ({ row }) => (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                        onClick={() => {
                            setQuestionToDelete({ id: row.original.id, text: row.original.content.question_text });
                            setIsDialogOpen(true);
                        }}
                    >
                        <Trash2 className="h-4 w-4" />
                    </Button>
                ),
            }),
        ],
        [handleViewQuestion],
    )

    const table = useReactTable({
        data: questionsData,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        onSortingChange: setSorting,
        state: {
            sorting,
        },
        initialState: {
            pagination: {
                pageSize: 10,
            },
        },
    })

    return (
        <div className="flex flex-col md:flex-row gap-8">
            <div className="flex-1">
                <Card>
                    <CardContent className="p-6">
                        {/* Filters */}
                        <div className="flex flex-col items-center justify-between sm:flex-row gap-4 mb-6 mt-4">
                            <div className="flex flex-wrap gap-2 items-center">
                                <div className="relative w-96">
                                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search questions..."
                                        className="pl-8"
                                        value={questionSearch || ""}
                                        onChange={handleSearchChange}
                                    />
                                </div>
                                {Object.entries(filterOptions).map(([filterType, options]) => {
                                    const opts =
                                        filterType === "category" ? renderCategoryOptions() : options;
                                    return renderFilterPopover(filterType, opts);
                                })}
                            </div>
                            <div className="">
                                <Badge variant="outline" className="text-sm ml-2">
                                    {totalCount} Total Questions
                                </Badge>
                            </div>
                        </div>

                        {/* Table */}
                        <>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        {table.getHeaderGroups().map((headerGroup) => (
                                            <TableRow key={headerGroup.id}>
                                                {headerGroup.headers.map((header) => (
                                                    <TableHead key={header.id} className="px-4 py-3">
                                                        {header.isPlaceholder ? null : (
                                                            <div
                                                                className={`flex items-center gap-2 ${header.column.getCanSort() ? "cursor-pointer select-none" : ""
                                                                    }`}
                                                                onClick={header.column.getToggleSortingHandler()}
                                                            >
                                                                {flexRender(header.column.columnDef.header, header.getContext())}
                                                                {header.column.getCanSort() && (
                                                                    <div className="flex flex-col">
                                                                        <ChevronUp
                                                                            className={`h-3 w-3 ${header.column.getIsSorted() === "asc"
                                                                                ? "text-foreground"
                                                                                : "text-muted-foreground"
                                                                                }`}
                                                                        />
                                                                        <ChevronDown
                                                                            className={`h-3 w-3 -mt-1 ${header.column.getIsSorted() === "desc"
                                                                                ? "text-foreground"
                                                                                : "text-muted-foreground"
                                                                                }`}
                                                                        />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </TableHead>
                                                ))}
                                            </TableRow>
                                        ))}
                                    </TableHeader>
                                    <TableBody>
                                        {table.getRowModel().rows.length > 0 ? (

                                            table.getRowModel().rows.map((row) => (
                                                <TableRow key={row.id} className="hover:bg-muted/50">
                                                    {row.getVisibleCells().map((cell) => (
                                                        <TableCell key={cell.id} className="px-4 py-3">
                                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={columns.length}
                                                    className="h-24 text-center"
                                                >
                                                    No results found. No questions match your filter. Please clear the filter and try again.
                                                </TableCell>
                                            </TableRow>
                                        )
                                        }
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination */}
                            <div className="flex items-center justify-between space-x-2 py-4">
                                <div className="text-sm text-muted-foreground">
                                    Showing {currentFilters.skip! + 1} to{" "}
                                    {Math.min(currentFilters.skip! + pageSize, totalCount)} of {totalCount} questions
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                    >
                                        Previous
                                    </Button>
                                    <span className="text-sm">
                                        Page {currentPage} of {totalPages}
                                    </span>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        </>
                    </CardContent>
                </Card>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogTitle>Confirm Deletion</DialogTitle>
                    <DialogDescription>
                        Are you sure you want to delete the following question?
                    </DialogDescription>

                    <p className="p-3 bg-muted rounded-md text-sm line-clamp-3">
                        {questionToDelete?.text}
                    </p>

                    <DialogDescription>
                        This action cannot be undone.
                    </DialogDescription>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button variant="default" onClick={handleConfirmDelete}>
                            Confirm
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>

    )
}