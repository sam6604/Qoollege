"use client";

import { Button } from "@/components/ui/button";
import { usePathname, useRouter } from "next/navigation";
import { useState, useMemo, useCallback, useEffect } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  flexRender,
  createColumnHelper,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/use-debounce";
import { LaTeXRenderer } from "@/components/latex-renderer";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ChevronRight, Loader2 } from "lucide-react";
import { AssignStaffDialog } from "@/components/admin/testquestions/assign-staff-dialog";

interface QuestionData {
  id: string;
  content: {
    question_text: string;
    choices?: Array<{ text: string; is_correct: boolean }>;
    [key: string]: unknown;
  };
  testType: string;
  subject: string;
  category: string | null;
  difficulty: string;
  tags: string[] | null;
  status: string;
  needsCal: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  assignedUser?: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  } | null;
}

interface QuestionFilters {
  search?: string;
  skip?: number;
  limit?: number;
  test_type?: string | string[];
  subject?: string | string[];
  category?: string | string[];
  difficulty?: string | string[];
  status?: string | string[];
  needs_cal?: boolean;
  assignee?: string | string[];
}

interface AssigneeOption {
  value: string;
  label: string;
  email: string;
  questionCount: number;
  checked: boolean;
}

interface QuestionsTableProps {
  questionsData: QuestionData[];
  currentFilters: QuestionFilters;
  totalCount: number;
  assigneeOptions?: AssigneeOption[];
  isStaff?: boolean;
  currentUserId?: string;
}

const columnHelper = createColumnHelper<QuestionData>();

// Category options
const CATEGORY_OPTIONS = [
  "Craft and Structure",
  "Information and Ideas", 
  "Standard English Conventions",
  "Expression of Ideas",
  "Algebra",
  "Advanced Math",
  "Problem Solving and Data Analysis",
  "Geometry and Trigonometry"
];

// Test type options
const TEST_TYPE_OPTIONS = ["SAT", "ACT", "PSAT"];

// Subject options
const SUBJECT_OPTIONS = ["MATH", "EBRW"];

// Difficulty options
const DIFFICULTY_OPTIONS = ["EASY", "MEDIUM", "HARD"];

// Status options
const STATUS_OPTIONS = ["PUBLISHED", "DRAFT"];

// Needs Cal options
const NEEDS_CAL_OPTIONS = ["true", "false"];

// Helper function to normalize filter values
const normalizeFilter = (value: string | string[] | undefined): string[] => {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
};

export function QuestionsTable({
  questionsData,
  currentFilters,
  totalCount,
  assigneeOptions = [],
  isStaff = false,
  currentUserId,
}: QuestionsTableProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [mounted, setMounted] = useState(false);
  
  // Row selection state - initialize empty to avoid hydration mismatch
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  // Track if all questions are selected (across all pages)
  const [selectAll, setSelectAll] = useState(false);
  
  // Dialog state
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  
  // Loading states
  const [isFilterLoading, setIsFilterLoading] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);

  // Individual state variables for each filter - initialize from currentFilters
  const [testType, setTestType] = useState<string[]>(normalizeFilter(currentFilters.test_type));
  const [subject, setSubject] = useState<string[]>(normalizeFilter(currentFilters.subject));
  const [category, setCategory] = useState<string[]>(normalizeFilter(currentFilters.category));
  const [difficulty, setDifficulty] = useState<string[]>(normalizeFilter(currentFilters.difficulty));
  const [status, setStatus] = useState<string[]>(normalizeFilter(currentFilters.status));
  const [needsCal, setNeedsCal] = useState<string>(
    currentFilters.needs_cal !== undefined && currentFilters.needs_cal !== null ? currentFilters.needs_cal.toString() : "",
  );
  const [assignee, setAssignee] = useState<string[]>(normalizeFilter(currentFilters.assignee));
  const [questionSearch, setQuestionSearch] = useState(currentFilters.search || "");
  const debouncedSearchQuery = useDebounce(questionSearch, 500);

  // Pagination state
  const currentPage = Math.floor((currentFilters.skip || 0) / (currentFilters.limit || 10)) + 1;
  const pageSize = currentFilters.limit || 10;
  const totalPages = Math.ceil(totalCount / pageSize);

  // Handle localStorage persistence
  useEffect(() => {
    // Load from localStorage on mount
    const storedSelection = localStorage.getItem('selectedQuestions');
    const storedSelectAll = localStorage.getItem('selectAllQuestions');
    
    if (storedSelection) {
      try {
        const parsed = JSON.parse(storedSelection);
        setRowSelection(parsed);
      } catch (e) {
        console.error('Failed to parse stored selection:', e);
      }
    }
    
    if (storedSelectAll === 'true') {
      setSelectAll(true);
    }
    
    setMounted(true);
  }, []);

  // Persist to localStorage whenever rowSelection changes (only after mount)
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('selectedQuestions', JSON.stringify(rowSelection));
    }
  }, [rowSelection, mounted]);

  // Persist selectAll state
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('selectAllQuestions', selectAll.toString());
    }
  }, [selectAll, mounted]);

  // Update URL when filters change
  useEffect(() => {
    const params = new URLSearchParams();
    
    if (debouncedSearchQuery) params.set("search", debouncedSearchQuery);
    if (testType.length > 0) testType.forEach(value => params.append("test_type", value));
    if (subject.length > 0) subject.forEach(value => params.append("subject", value));
    if (category.length > 0) category.forEach(value => params.append("category", value));
    if (difficulty.length > 0) difficulty.forEach(value => params.append("difficulty", value));
    if (status.length > 0) status.forEach(value => params.append("status", value));
    if (needsCal) params.set("needs_cal", needsCal);
    if (assignee.length > 0) assignee.forEach(value => params.append("assignee", value));
    
    // Reset to first page when filters change
    params.set("skip", "0");
    params.set("limit", "10");

    const newUrl = `${pathname}?${params.toString()}`;
    
    // Show loading state during filter changes
    setIsFilterLoading(true);
    router.push(newUrl);
  }, [debouncedSearchQuery, testType, subject, category, difficulty, status, needsCal, assignee, pathname, router]);

  // Clear filter loading state when new data arrives
  useEffect(() => {
    if (questionsData && questionsData.length >= 0) {
      setIsFilterLoading(false);
    }
  }, [questionsData]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuestionSearch(e.target.value);
  };

  const clearFilter = (filterType: string) => {
    switch (filterType) {
      case "test_type":
        setTestType([]);
        break;
      case "subject":
        setSubject([]);
        break;
      case "category":
        setCategory([]);
        break;
      case "difficulty":
        setDifficulty([]);
        break;
      case "status":
        setStatus([]);
        break;
      case "needs_cal":
        setNeedsCal("");
        break;
      case "assignee":
        setAssignee([]);
        break;
    }
  };

  const clearAllFilters = () => {
    setTestType([]);
    setSubject([]);
    setCategory([]);
    setDifficulty([]);
    setStatus([]);
    setNeedsCal("");
    setAssignee([]);
    setQuestionSearch("");
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (testType.length > 0) count++;
    if (subject.length > 0) count++;
    if (category.length > 0) count++;
    if (difficulty.length > 0) count++;
    if (status.length > 0) count++;
    if (needsCal) count++;
    if (assignee.length > 0) count++;
    if (questionSearch) count++;
    return count;
  };

  const getFilterCount = (filterValue: string | string[]) => {
    if (Array.isArray(filterValue)) {
      return filterValue.length;
    }
    return filterValue ? 1 : 0;
  };

  const renderCategoryOptions = () => {
    // Get unique categories from the data
    const uniqueCategories = Array.from(
      new Set(questionsData.map((q) => q.category).filter(Boolean))
    );
    return uniqueCategories.sort();
  };

  const handleViewQuestion = useCallback((questionId: string) => {
    router.push(`/admin/testquestions/${questionId}`);
  }, [router]);

  const handlePageChange = useCallback((newPage: number) => {
    const newSkip = (newPage - 1) * pageSize;
    const params = new URLSearchParams();
    
    if (debouncedSearchQuery) params.set("search", debouncedSearchQuery);
    if (testType.length > 0) testType.forEach(value => params.append("test_type", value));
    if (subject.length > 0) subject.forEach(value => params.append("subject", value));
    if (category.length > 0) category.forEach(value => params.append("category", value));
    if (difficulty.length > 0) difficulty.forEach(value => params.append("difficulty", value));
    if (status.length > 0) status.forEach(value => params.append("status", value));
    if (needsCal) params.set("needs_cal", needsCal);
    
    params.set("skip", newSkip.toString());
    params.set("limit", pageSize.toString());

    const newUrl = `${pathname}?${params.toString()}`;
    router.push(newUrl);
  }, [debouncedSearchQuery, testType, subject, category, difficulty, status, needsCal, pageSize, pathname, router]);

  // Calculate selected count
  const selectedCount = selectAll ? totalCount : Object.keys(rowSelection).length;
  
  // Check if filters are active
  const hasActiveFilters = () => {
    return debouncedSearchQuery || 
           testType.length > 0 || 
           subject.length > 0 || 
           category.length > 0 || 
           difficulty.length > 0 || 
           status.length > 0 || 
           needsCal !== "";
  };

  const handleAssignQuestions = () => {
    setIsAssignDialogOpen(true);
  };
  
  const handleAssignSuccess = () => {
    // Clear selection after successful assignment
    setRowSelection({});
    setSelectAll(false);
    localStorage.removeItem('selectedQuestions');
    localStorage.removeItem('selectAllQuestions');
    
    // Show loading state and refresh the page to get updated data
    setIsAssigning(true);
    router.refresh();
    
    // Clear loading state after a short delay to allow for refresh
    setTimeout(() => {
      setIsAssigning(false);
    }, 1000);
  };

  const columns = useMemo<ColumnDef<QuestionData>[]>(
    () => [
      // Only show select column if user is not Staff
      ...(isStaff ? [] : [{
        id: "select",
        header: ({ table }) => {
          const currentPageSelected = table.getIsAllPageRowsSelected() || 
                                     (table.getIsSomePageRowsSelected() && "indeterminate");
          
          return (
            <Checkbox
              checked={selectAll || currentPageSelected}
              onCheckedChange={(value) => {
                const isChecked = !!value;
                setSelectAll(isChecked);
                if (!isChecked) {
                  // Clear all selections
                  setRowSelection({});
                }
              }}
              aria-label={`Select all questions (${totalCount} total)`}
              aria-describedby="select-all-description"
            />
          );
        },
        cell: ({ row }) => {
          // If selectAll is true, show as selected
          const isSelected = selectAll || row.getIsSelected();
          
          return (
            <Checkbox
              checked={isSelected}
              onCheckedChange={(value) => {
                const isChecked = !!value;
                // If selectAll is true and user is unchecking, clear selectAll
                if (selectAll && !isChecked) {
                  setSelectAll(false);
                  setRowSelection({});
                }
                // If toggling individual checkbox, update row selection
                if (!selectAll) {
                  row.toggleSelected(isChecked);
                }
              }}
              aria-label="Select row"
            />
          );
        },
        enableSorting: false,
      } as ColumnDef<QuestionData>]),
      {
        accessorKey: "content",
        header: "Question Text",
        cell: ({ getValue }) => {
          const content = getValue() as QuestionData["content"];
          const questionText = content?.question_text || "No question text";
          // Truncate to match the screenshot
          const truncatedText = questionText.length > 80 ? questionText.substring(0, 80) + "..." : questionText;
          return (
            <div className="max-w-md text-sm">
              <LaTeXRenderer content={truncatedText} />
            </div>
          );
        },
      },
      {
        accessorKey: "testType",
        header: "Test Type",
        cell: ({ getValue }) => (
          <Badge variant="outline" className="bg-gray-100 text-gray-700 border-gray-200 text-xs">
            {getValue() as string}
          </Badge>
        ),
      },
      {
        accessorKey: "subject",
        header: "Subject",
        cell: ({ getValue }) => (
          <Badge variant="outline" className="bg-gray-100 text-gray-700 border-gray-200 text-xs">
            {getValue() as string}
          </Badge>
        ),
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ getValue }) => {
          const category = getValue() as string | null;
          return (
            <span className="text-sm text-gray-700">
              {category || "N/A"}
            </span>
          );
        },
      },
      {
        accessorKey: "difficulty",
        header: "Difficulty",
        cell: ({ getValue }) => {
          const difficulty = getValue() as string;
          let className = "";
          
          if (difficulty === "EASY") {
            className = "bg-green-100 text-green-800 border-green-200";
          } else if (difficulty === "MEDIUM") {
            className = "bg-yellow-100 text-yellow-800 border-yellow-200";
          } else if (difficulty === "HARD") {
            className = "bg-red-100 text-red-800 border-red-200";
          } else {
            className = "bg-gray-100 text-gray-800 border-gray-200";
          }
          
          return (
            <Badge variant="outline" className={`${className} text-xs`}>
              {difficulty}
            </Badge>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ getValue }) => {
          const status = getValue() as string;
          let className = "";
          
          if (status === "PUBLISHED") {
            className = "bg-green-100 text-green-800 border-green-200";
          } else {
            className = "bg-gray-100 text-gray-800 border-gray-200";
          }
          
          return (
            <Badge variant="outline" className={`${className} text-xs`}>
              {status}
            </Badge>
          );
        },
      },
      {
        accessorKey: "needsCal",
        header: "Needs Cal",
        cell: ({ getValue }) => {
          const needsCal = getValue() as boolean;
          let className = "";
          
          if (needsCal) {
            className = "bg-gray-100 text-gray-800 border-gray-200";
          } else {
            className = "bg-white text-gray-600 border-gray-200";
          }
          
          return (
            <Badge variant="outline" className={`${className} text-xs`}>
              {needsCal ? "Yes" : "False"}
            </Badge>
          );
        },
      },
      {
        accessorKey: "assignedUser",
        header: "Assigned To",
        cell: ({ getValue }) => {
          const assignedUser = getValue() as QuestionData["assignedUser"];
          return (
            <div className="text-sm">
              {assignedUser?.email ? (
                <span className="text-muted-foreground">{assignedUser.email}</span>
              ) : (
                <span className="text-muted-foreground">Unassigned</span>
              )}
            </div>
          );
        },
      },
    ],
    [handleViewQuestion, selectAll, isStaff]
  );

  const table = useReactTable({
    data: questionsData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    state: {
      sorting,
      rowSelection,
    },
    enableRowSelection: !isStaff, // Disable row selection for Staff users
    onRowSelectionChange: setRowSelection,
    getRowId: (row) => row.id,
  });

  return (
    <div className="flex flex-col md:flex-row gap-8">
      <div className="flex-1">
        <Card>
          <CardContent className="p-6">
            {/* Assign Questions Button - only show for non-Staff users */}
            {!isStaff && selectedCount > 0 && (
              <div className="mb-4 flex justify-end">
                <Button 
                  onClick={handleAssignQuestions} 
                  className="flex items-center gap-2"
                  disabled={isFilterLoading || isAssigning}
                >
                  <ChevronRight className="h-4 w-4" />
                  Assign {selectedCount} {selectedCount === 1 ? "Question" : "Questions"}
                </Button>
              </div>
            )}
            
            {/* Search and Filters */}
            <div className="flex flex-col items-center justify-between sm:flex-row gap-4 mb-6 mt-4">
              <div className="flex flex-wrap gap-2 items-center">
                 <div className="relative w-96">
                   <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                   <Input
                     placeholder="Search questions..."
                     className="pl-8 text-sm"
                     value={questionSearch || ""}
                     onChange={handleSearchChange}
                   />
                 </div>
                
                {/* Filter Dropdowns */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Test Type
                      {testType.length > 0 && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(testType)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    <div className="p-2">
                      {TEST_TYPE_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`test-type-${option}`}
                            checked={testType.includes(option)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setTestType([...testType, option]);
                              } else {
                                setTestType(testType.filter(v => v !== option));
                              }
                            }}
                          />
                          <Label htmlFor={`test-type-${option}`} className="text-sm cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </div>
                    {testType.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setTestType([])}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Subject
                      {subject.length > 0 && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(subject)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    <div className="p-2">
                      {SUBJECT_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`subject-${option}`}
                            checked={subject.includes(option)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSubject([...subject, option]);
                              } else {
                                setSubject(subject.filter(v => v !== option));
                              }
                            }}
                          />
                          <Label htmlFor={`subject-${option}`} className="text-sm cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </div>
                    {subject.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setSubject([])}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Category
                      {category.length > 0 && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(category)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-64 max-h-60 overflow-y-auto">
                    <div className="p-2">
                      {CATEGORY_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`category-${option}`}
                            checked={category.includes(option)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setCategory([...category, option]);
                              } else {
                                setCategory(category.filter(v => v !== option));
                              }
                            }}
                          />
                          <Label htmlFor={`category-${option}`} className="text-sm cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </div>
                    {category.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setCategory([])}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Difficulty
                      {difficulty.length > 0 && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(difficulty)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    <div className="p-2">
                      {DIFFICULTY_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`difficulty-${option}`}
                            checked={difficulty.includes(option)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setDifficulty([...difficulty, option]);
                              } else {
                                setDifficulty(difficulty.filter(v => v !== option));
                              }
                            }}
                          />
                          <Label htmlFor={`difficulty-${option}`} className="text-sm cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </div>
                    {difficulty.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setDifficulty([])}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Status
                      {status.length > 0 && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(status)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    <div className="p-2">
                      {STATUS_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <Checkbox
                            id={`status-${option}`}
                            checked={status.includes(option)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setStatus([...status, option]);
                              } else {
                                setStatus(status.filter(v => v !== option));
                              }
                            }}
                          />
                          <Label htmlFor={`status-${option}`} className="text-sm cursor-pointer">
                            {option}
                          </Label>
                        </div>
                      ))}
                    </div>
                    {status.length > 0 && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setStatus([])}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs relative"
                    >
                      Needs Cal
                      {needsCal && (
                        <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {getFilterCount(needsCal)}
                        </span>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-48">
                    <RadioGroup value={needsCal} onValueChange={setNeedsCal} className="p-2">
                      {NEEDS_CAL_OPTIONS.map((option) => (
                        <div key={option} className="flex items-center space-x-2">
                          <RadioGroupItem value={option} id={`needs-cal-${option}`} />
                          <Label htmlFor={`needs-cal-${option}`} className="text-sm cursor-pointer">
                            {option === "true" ? "Yes" : "No"}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                    {needsCal && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setNeedsCal("")}>
                          Clear filters
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Assignee Filter */}
                {assigneeOptions.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs relative"
                      >
                        Assignee
                        {assignee.length > 0 && (
                          <span className="ml-2 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                            {getFilterCount(assignee)}
                          </span>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-80 max-h-[400px] overflow-y-auto">
                      <div className="p-2 space-y-1">
                        {assigneeOptions.map((option) => (
                          <div
                            key={option.value}
                            className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-muted"
                          >
                            <div className="flex items-center space-x-2 flex-1 min-w-0">
                              <Checkbox
                                id={`assignee-${option.value}`}
                                checked={assignee.includes(option.value)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setAssignee([...assignee, option.value]);
                                  } else {
                                    setAssignee(assignee.filter(v => v !== option.value));
                                  }
                                }}
                              />
                              <div className="flex-1 min-w-0">
                                <Label htmlFor={`assignee-${option.value}`} className="text-sm cursor-pointer truncate block">
                                  {option.label}
                                </Label>
                                <div className="text-xs text-muted-foreground truncate">
                                  {option.email}
                                </div>
                              </div>
                            </div>
                            <Badge variant="outline" className="text-xs whitespace-nowrap ml-2">
                              {option.questionCount}
                            </Badge>
                          </div>
                        ))}
                      </div>
                      {assignee.length > 0 && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setAssignee([])}>
                            Clear filters
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              <div className="flex items-center gap-4">
                {hasActiveFilters() && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearAllFilters}
                    className="h-8 text-xs text-muted-foreground hover:text-destructive"
                  >
                    <X className="h-3 w-3 mr-1" />
                    Clear All ({getActiveFiltersCount()})
                  </Button>
                )}
                <div className="text-sm text-muted-foreground">
                  {totalCount} Total Questions
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="rounded-md border">
              {/* Hidden description for select-all checkbox accessibility */}
              <div id="select-all-description" className="sr-only">
                Select or deselect all {totalCount} questions in the table
              </div>
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} className="relative text-xs font-medium">
                          {header.isPlaceholder
                            ? null
                            : (
                              <div className="flex items-center gap-1">
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext()
                                )}
                                {header.column.getCanSort() && (
                                  <div className="flex flex-col">
                                    <ChevronUp className="h-3 w-3" />
                                    <ChevronDown className="h-3 w-3" />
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
                  {(isFilterLoading || isAssigning) ? (
                    <TableRow>
                      <TableCell
                        colSpan={columns.length}
                        className="h-24 text-center"
                      >
                        <div className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm text-muted-foreground">
                            {isAssigning ? "Updating assignments..." : "Loading questions..."}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : table.getRowModel().rows?.length ? (
                    table.getRowModel().rows.map((row) => (
                      <TableRow
                        key={row.id}
                        data-state={row.getIsSelected() && "selected"}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={(e) => {
                          // Don't navigate if clicking on checkbox or its wrapper
                          const target = e.target as HTMLElement;
                          const isCheckbox = target.closest('input[type="checkbox"]') || 
                                            target.closest('button[role="checkbox"]') ||
                                            target.tagName === 'BUTTON' ||
                                            target.tagName === 'INPUT';
                          if (!isCheckbox) {
                            handleViewQuestion(row.original.id);
                          }
                        }}
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id} className="text-sm">
                            {flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext()
                            )}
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
                        No questions found.
                      </TableCell>
                    </TableRow>
                  )}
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
                  disabled={currentPage === 1 || isFilterLoading || isAssigning}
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
                  disabled={currentPage === totalPages || isFilterLoading || isAssigning}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Assign Questions Dialog - only show for non-Staff users */}
      {!isStaff && (
        <AssignStaffDialog
          open={isAssignDialogOpen}
          onClose={() => setIsAssignDialogOpen(false)}
          selectedQuestions={Object.keys(rowSelection)}
          selectAll={selectAll}
          filters={{
            search: debouncedSearchQuery || undefined,
            test_type: testType.length > 0 ? testType : undefined,
            subject: subject.length > 0 ? subject : undefined,
            category: category.length > 0 ? category : undefined,
            difficulty: difficulty.length > 0 ? difficulty : undefined,
            status: status.length > 0 ? status : undefined,
            needs_cal: needsCal !== "" ? needsCal === "true" : undefined,
          }}
          onAssignSuccess={handleAssignSuccess}
        />
      )}
    </div>
  );
}