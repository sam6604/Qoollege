"use client";

import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Trash2,
  UserPlus,
  Users,
  GraduationCap,
  Check,
  ChevronsUpDown,
  MoreHorizontal,
  Loader2,
  UsersRound,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ServerPaginatedTable } from "@/components/ui/server-paginated-table";
import { Input } from "@/components/ui/input";
import {
  searchCounselors,
  searchUnassignedStudents,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  countMatchingUnassignedStudents,
  bulkAssignCounselor,
  type CounselorAssignment,
  type UserOption,
  type AssignmentStats,
} from "@/lib/actions/admin/counselor-assignments";

// Types
interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}

interface CounsellorAssignmentClientProps {
  assignmentsData: CounselorAssignment[];
  pagination: PaginationInfo;
  stats: AssignmentStats;
}

// Debounce hook
function useDebounce<T extends (...args: Parameters<T>) => void>(
  callback: T,
  delay: number
): T {
  const timeoutRef = { current: null as NodeJS.Timeout | null };

  return useCallback(
    ((...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    }) as T,
    [callback, delay]
  );
}

export function CounsellorAssignmentClient({
  assignmentsData,
  pagination,
  stats,
}: CounsellorAssignmentClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Dialog states
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isReassignDialogOpen, setIsReassignDialogOpen] = useState(false);
  const [assignmentToDelete, setAssignmentToDelete] =
    useState<CounselorAssignment | null>(null);
  const [assignmentToReassign, setAssignmentToReassign] =
    useState<CounselorAssignment | null>(null);

  // Selection states
  const [selectedCounsellor, setSelectedCounsellor] = useState<string>("");
  const [selectedStudent, setSelectedStudent] = useState<string>("");
  const [newCounsellorId, setNewCounsellorId] = useState<string>("");

  // Popover open states
  const [openCounsellor, setOpenCounsellor] = useState(false);
  const [openStudent, setOpenStudent] = useState(false);
  const [openNewCounsellor, setOpenNewCounsellor] = useState(false);

  // Async search states
  const [counsellorOptions, setCounsellorOptions] = useState<UserOption[]>([]);
  const [studentOptions, setStudentOptions] = useState<UserOption[]>([]);
  const [newCounsellorOptions, setNewCounsellorOptions] = useState<
    UserOption[]
  >([]);
  const [isLoadingCounsellors, setIsLoadingCounsellors] = useState(false);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [isLoadingNewCounsellors, setIsLoadingNewCounsellors] = useState(false);

  // Loading states
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bulk assign states
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [bulkSearchQuery, setBulkSearchQuery] = useState("");
  const [bulkMatchingCount, setBulkMatchingCount] = useState<number | null>(null);
  const [isLoadingBulkCount, setIsLoadingBulkCount] = useState(false);
  const [bulkCounsellorId, setBulkCounsellorId] = useState("");
  const [openBulkCounsellor, setOpenBulkCounsellor] = useState(false);
  const [bulkCounsellorOptions, setBulkCounsellorOptions] = useState<UserOption[]>([]);
  const [isLoadingBulkCounsellors, setIsLoadingBulkCounsellors] = useState(false);
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);

  // Fetch counsellors for dropdown
  const fetchCounsellors = useCallback(async (query: string = "") => {
    setIsLoadingCounsellors(true);
    try {
      const results = await searchCounselors(query, 10);
      setCounsellorOptions(results);
    } catch (error) {
      console.error("Error fetching counsellors:", error);
      toast.error("Failed to load counsellors");
    } finally {
      setIsLoadingCounsellors(false);
    }
  }, []);

  // Fetch students for dropdown
  const fetchStudents = useCallback(async (query: string = "") => {
    setIsLoadingStudents(true);
    try {
      const results = await searchUnassignedStudents(query, 10);
      setStudentOptions(results);
    } catch (error) {
      console.error("Error fetching students:", error);
      toast.error("Failed to load students");
    } finally {
      setIsLoadingStudents(false);
    }
  }, []);

  // Fetch counsellors for reassign dropdown
  const fetchNewCounsellors = useCallback(
    async (query: string = "") => {
      setIsLoadingNewCounsellors(true);
      try {
        const results = await searchCounselors(query, 10);
        // Filter out the current counselor
        setNewCounsellorOptions(
          results.filter((c) => c.id !== assignmentToReassign?.counselorId)
        );
      } catch (error) {
        console.error("Error fetching counsellors:", error);
        toast.error("Failed to load counsellors");
      } finally {
        setIsLoadingNewCounsellors(false);
      }
    },
    [assignmentToReassign?.counselorId]
  );

  // Fetch counsellors for bulk assign dropdown
  const fetchBulkCounsellors = useCallback(async (query: string = "") => {
    setIsLoadingBulkCounsellors(true);
    try {
      const results = await searchCounselors(query, 10);
      setBulkCounsellorOptions(results);
    } catch (error) {
      console.error("Error fetching counsellors:", error);
      toast.error("Failed to load counsellors");
    } finally {
      setIsLoadingBulkCounsellors(false);
    }
  }, []);

  // Fetch matching student count for bulk assign
  const fetchBulkMatchingCount = useCallback(async (query: string) => {
    setIsLoadingBulkCount(true);
    try {
      const count = await countMatchingUnassignedStudents(query);
      setBulkMatchingCount(count);
    } catch (error) {
      console.error("Error fetching count:", error);
      setBulkMatchingCount(null);
    } finally {
      setIsLoadingBulkCount(false);
    }
  }, []);

  // Debounced search functions
  const debouncedFetchCounsellors = useDebounce(fetchCounsellors, 300);
  const debouncedFetchStudents = useDebounce(fetchStudents, 300);
  const debouncedFetchNewCounsellors = useDebounce(fetchNewCounsellors, 300);
  const debouncedFetchBulkCounsellors = useDebounce(fetchBulkCounsellors, 300);
  const debouncedFetchBulkCount = useDebounce(fetchBulkMatchingCount, 300);

  // Load initial options when dropdowns open
  const handleCounsellorOpen = (open: boolean) => {
    setOpenCounsellor(open);
    if (open && counsellorOptions.length === 0) {
      fetchCounsellors("");
    }
  };

  const handleStudentOpen = (open: boolean) => {
    setOpenStudent(open);
    if (open && studentOptions.length === 0) {
      fetchStudents("");
    }
  };

  const handleNewCounsellorOpen = (open: boolean) => {
    setOpenNewCounsellor(open);
    if (open) {
      fetchNewCounsellors("");
    }
  };

  // Handle bulk counsellor dropdown open
  const handleBulkCounsellorOpen = (open: boolean) => {
    setOpenBulkCounsellor(open);
    if (open && bulkCounsellorOptions.length === 0) {
      fetchBulkCounsellors("");
    }
  };

  // Handle bulk dialog open - fetch initial count
  const handleBulkDialogOpen = (open: boolean) => {
    setIsBulkDialogOpen(open);
    if (open) {
      setBulkSearchQuery("");
      setBulkCounsellorId("");
      setBulkCounsellorOptions([]);
      setBulkMatchingCount(stats.unassignedStudents);
    }
  };

  // Handle bulk search query change
  const handleBulkSearchChange = (value: string) => {
    setBulkSearchQuery(value);
    debouncedFetchBulkCount(value);
  };

  // Handle bulk assign
  const handleBulkAssign = async () => {
    if (!bulkCounsellorId) {
      toast.error("Please select a counsellor.");
      return;
    }

    if (bulkMatchingCount === 0) {
      toast.error("No students match the filter.");
      return;
    }

    setIsBulkAssigning(true);
    try {
      const result = await bulkAssignCounselor(bulkCounsellorId, bulkSearchQuery);
      if (result.success) {
        const counsellor = bulkCounsellorOptions.find((c) => c.id === bulkCounsellorId);
        const counsellorName = counsellor ? getDisplayName(counsellor) : "the counsellor";
        toast.success(`Assigned ${result.assignedCount} students to ${counsellorName}.`);
        setIsBulkDialogOpen(false);
        setBulkSearchQuery("");
        setBulkCounsellorId("");
        setBulkCounsellorOptions([]);
        setBulkMatchingCount(null);
        startTransition(() => {
          router.refresh();
        });
      } else {
        toast.error(result.error || "Failed to bulk assign.");
      }
    } catch (error) {
      toast.error("Failed to bulk assign. Please try again.");
    } finally {
      setIsBulkAssigning(false);
    }
  };

  // Get selected bulk counsellor
  const getSelectedBulkCounsellor = () =>
    bulkCounsellorOptions.find((c) => c.id === bulkCounsellorId);

  // Create assignment handler
  const handleCreateAssignment = async () => {
    if (!selectedCounsellor || !selectedStudent) {
      toast.error("Please select both a counsellor and a student.");
      return;
    }

    setIsCreating(true);
    try {
      const result = await createAssignment(selectedCounsellor, selectedStudent);
      if (result.success) {
        toast.success("Counsellor assigned successfully.");
        setSelectedCounsellor("");
        setSelectedStudent("");
        setIsCreateDialogOpen(false);
        setCounsellorOptions([]);
        setStudentOptions([]);
        startTransition(() => {
          router.refresh();
        });
      } else {
        toast.error(result.error || "Failed to create assignment.");
      }
    } catch (error) {
      toast.error("Failed to create assignment. Please try again.");
    } finally {
      setIsCreating(false);
    }
  };

  // Delete assignment handler
  const handleDeleteAssignment = async (assignmentId: string) => {
    setIsDeleting(true);
    try {
      const result = await deleteAssignment(assignmentId);
      if (result.success) {
        toast.success("Assignment removed successfully.");
        setAssignmentToDelete(null);
        startTransition(() => {
          router.refresh();
        });
      } else {
        toast.error(result.error || "Failed to remove assignment.");
      }
    } catch (error) {
      toast.error("Failed to remove assignment. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Reassign handler
  const handleReassign = (assignment: CounselorAssignment) => {
    setAssignmentToReassign(assignment);
    setNewCounsellorId("");
    setNewCounsellorOptions([]);
    setIsReassignDialogOpen(true);
  };

  // Update assignment handler
  const handleUpdateAssignment = async () => {
    if (!assignmentToReassign || !newCounsellorId) {
      toast.error("Please select a new counsellor.");
      return;
    }

    setIsUpdating(true);
    try {
      const result = await updateAssignment(
        assignmentToReassign.id,
        newCounsellorId
      );
      if (result.success) {
        toast.success("Counsellor reassigned successfully.");
        setAssignmentToReassign(null);
        setIsReassignDialogOpen(false);
        setNewCounsellorOptions([]);
        startTransition(() => {
          router.refresh();
        });
      } else {
        toast.error(result.error || "Failed to reassign counsellor.");
      }
    } catch (error) {
      toast.error("Failed to reassign counsellor. Please try again.");
    } finally {
      setIsUpdating(false);
    }
  };

  // Get display name for a user
  const getDisplayName = (user: UserOption | null) => {
    if (!user) return "Unknown";
    const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
    return name || user.email;
  };

  // Find selected user from options
  const getSelectedCounsellor = () =>
    counsellorOptions.find((c) => c.id === selectedCounsellor);
  const getSelectedStudent = () =>
    studentOptions.find((s) => s.id === selectedStudent);
  const getSelectedNewCounsellor = () =>
    newCounsellorOptions.find((c) => c.id === newCounsellorId);

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Counsellors
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalCounselors}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Students
            </CardTitle>
            <GraduationCap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalStudents}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Unassigned Students
            </CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.unassignedStudents}</div>
          </CardContent>
        </Card>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col md:flex-row gap-2">
        {/* Create Assignment Dialog */}
        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto">
              <UserPlus className="h-4 w-4 mr-2" />
              Assign Counsellor to Student
            </Button>
          </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Assign Counsellor to Student</DialogTitle>
            <DialogDescription>
              Select a counsellor and student to create a new assignment.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="counsellor">Counsellor</Label>
              <Popover open={openCounsellor} onOpenChange={handleCounsellorOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openCounsellor}
                    className="w-full justify-between"
                  >
                    {selectedCounsellor
                      ? getDisplayName(getSelectedCounsellor() || null)
                      : "Select counsellor..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-[--radix-popover-trigger-width] p-0"
                  align="start"
                >
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search counsellor..."
                      onValueChange={(value) => debouncedFetchCounsellors(value)}
                    />
                    <CommandList>
                      {isLoadingCounsellors ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      ) : counsellorOptions.length === 0 ? (
                        <CommandEmpty>No counsellor found.</CommandEmpty>
                      ) : (
                        <CommandGroup>
                          {counsellorOptions.map((counsellor) => (
                            <CommandItem
                              key={counsellor.id}
                              value={counsellor.id}
                              onSelect={(currentValue) => {
                                setSelectedCounsellor(
                                  currentValue === selectedCounsellor
                                    ? ""
                                    : currentValue
                                );
                                setOpenCounsellor(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedCounsellor === counsellor.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {getDisplayName(counsellor)} ({counsellor.email})
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="student">Student</Label>
              <Popover open={openStudent} onOpenChange={handleStudentOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openStudent}
                    className="w-full justify-between"
                  >
                    {selectedStudent
                      ? getDisplayName(getSelectedStudent() || null)
                      : "Select student..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-[--radix-popover-trigger-width] p-0"
                  align="start"
                >
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search student..."
                      onValueChange={(value) => debouncedFetchStudents(value)}
                    />
                    <CommandList>
                      {isLoadingStudents ? (
                        <div className="flex items-center justify-center py-6">
                          <Loader2 className="h-4 w-4 animate-spin" />
                        </div>
                      ) : studentOptions.length === 0 ? (
                        <CommandEmpty>No unassigned student found.</CommandEmpty>
                      ) : (
                        <CommandGroup>
                          {studentOptions.map((student) => (
                            <CommandItem
                              key={student.id}
                              value={student.id}
                              onSelect={(currentValue) => {
                                setSelectedStudent(
                                  currentValue === selectedStudent
                                    ? ""
                                    : currentValue
                                );
                                setOpenStudent(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedStudent === student.id
                                    ? "opacity-100"
                                    : "opacity-0"
                                )}
                              />
                              {getDisplayName(student)} ({student.email})
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateAssignment}
              disabled={isCreating || !selectedCounsellor || !selectedStudent}
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Assignment"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

        {/* Bulk Assign Dialog */}
        <Dialog open={isBulkDialogOpen} onOpenChange={handleBulkDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full md:w-auto">
              <UsersRound className="h-4 w-4 mr-2" />
              Bulk Assign Counsellor
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Bulk Assign Counsellor</DialogTitle>
              <DialogDescription>
                Assign a counsellor to multiple unassigned students at once.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="bulk-filter">Filter Students</Label>
                <Input
                  id="bulk-filter"
                  placeholder="Search by name or email..."
                  value={bulkSearchQuery}
                  onChange={(e) => handleBulkSearchChange(e.target.value)}
                />
                <p className="text-sm text-muted-foreground">
                  {isLoadingBulkCount ? (
                    <span className="flex items-center gap-1">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Counting...
                    </span>
                  ) : bulkMatchingCount !== null ? (
                    <>
                      <span className="font-medium">{bulkMatchingCount}</span>{" "}
                      {bulkMatchingCount === 1 ? "student" : "students"} will be assigned
                      {bulkSearchQuery && ` (matching "${bulkSearchQuery}")`}
                    </>
                  ) : (
                    "Enter a filter to see matching students"
                  )}
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bulk-counsellor">Counsellor</Label>
                <Popover open={openBulkCounsellor} onOpenChange={handleBulkCounsellorOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openBulkCounsellor}
                      className="w-full justify-between"
                    >
                      {bulkCounsellorId
                        ? getDisplayName(getSelectedBulkCounsellor() || null)
                        : "Select counsellor..."}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-[--radix-popover-trigger-width] p-0"
                    align="start"
                  >
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search counsellor..."
                        onValueChange={(value) => debouncedFetchBulkCounsellors(value)}
                      />
                      <CommandList>
                        {isLoadingBulkCounsellors ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="h-4 w-4 animate-spin" />
                          </div>
                        ) : bulkCounsellorOptions.length === 0 ? (
                          <CommandEmpty>No counsellor found.</CommandEmpty>
                        ) : (
                          <CommandGroup>
                            {bulkCounsellorOptions.map((counsellor) => (
                              <CommandItem
                                key={counsellor.id}
                                value={counsellor.id}
                                onSelect={(currentValue) => {
                                  setBulkCounsellorId(
                                    currentValue === bulkCounsellorId
                                      ? ""
                                      : currentValue
                                  );
                                  setOpenBulkCounsellor(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    bulkCounsellorId === counsellor.id
                                      ? "opacity-100"
                                      : "opacity-0"
                                  )}
                                />
                                {getDisplayName(counsellor)} ({counsellor.email})
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        )}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setIsBulkDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleBulkAssign}
                disabled={isBulkAssigning || !bulkCounsellorId || bulkMatchingCount === 0}
              >
                {isBulkAssigning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Assigning...
                  </>
                ) : (
                  `Assign ${bulkMatchingCount ?? 0} Students`
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Reassign Counsellor Dialog */}
      <Dialog
        open={isReassignDialogOpen}
        onOpenChange={setIsReassignDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reassign Counsellor</DialogTitle>
            <DialogDescription>
              Reassign a new counsellor to{" "}
              {getDisplayName(assignmentToReassign?.student || null)}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Label htmlFor="counsellor">New Counsellor</Label>
            <Popover
              open={openNewCounsellor}
              onOpenChange={handleNewCounsellorOpen}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={openNewCounsellor}
                  className="w-full justify-between"
                >
                  {newCounsellorId
                    ? getDisplayName(getSelectedNewCounsellor() || null)
                    : "Select new counsellor..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-[--radix-popover-trigger-width] p-0"
                align="start"
              >
                <Command shouldFilter={false}>
                  <CommandInput
                    placeholder="Search counsellor..."
                    onValueChange={(value) => debouncedFetchNewCounsellors(value)}
                  />
                  <CommandList>
                    {isLoadingNewCounsellors ? (
                      <div className="flex items-center justify-center py-6">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : newCounsellorOptions.length === 0 ? (
                      <CommandEmpty>No counsellor found.</CommandEmpty>
                    ) : (
                      <CommandGroup>
                        {newCounsellorOptions.map((counsellor) => (
                          <CommandItem
                            key={counsellor.id}
                            value={counsellor.id}
                            onSelect={(currentValue) => {
                              setNewCounsellorId(
                                currentValue === newCounsellorId
                                  ? ""
                                  : currentValue
                              );
                              setOpenNewCounsellor(false);
                            }}
                          >
                            <Check
                              className={cn(
                                "mr-2 h-4 w-4",
                                newCounsellorId === counsellor.id
                                  ? "opacity-100"
                                  : "opacity-0"
                              )}
                            />
                            {getDisplayName(counsellor)} ({counsellor.email})
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setIsReassignDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateAssignment}
              disabled={isUpdating || !newCounsellorId}
            >
              {isUpdating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Reassigning...
                </>
              ) : (
                "Reassign"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assignments Table */}
      <ServerPaginatedTable
        data={assignmentsData}
        pagination={pagination}
        isLoading={isPending}
        title="Current Assignments"
        description="View and manage existing counsellor-student assignments."
        headers={["Student", "Counsellor", "Actions"]}
        emptyMessage="No assignments found."
      >
        {assignmentsData.map((assignment) => (
          <TableRow key={assignment.id}>
            <TableCell>
              <div className="font-medium">
                {getDisplayName(assignment.student)}
              </div>
              <div className="text-sm text-muted-foreground">
                {assignment.student?.email || "No email"}
              </div>
            </TableCell>
            <TableCell>
              <div className="font-medium">
                {getDisplayName(assignment.counselor)}
              </div>
              <div className="text-sm text-muted-foreground">
                {assignment.counselor?.email || "No email"}
              </div>
            </TableCell>
            <TableCell className="text-right">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => handleReassign(assignment)}>
                    Reassign Counsellor
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setAssignmentToDelete(assignment)}
                    className="text-red-600 focus:text-red-600"
                  >
                    Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </ServerPaginatedTable>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!assignmentToDelete}
        onOpenChange={(open) => !open && setAssignmentToDelete(null)}
      >
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Confirm Assignment Removal</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this assignment? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {assignmentToDelete && (
            <div className="py-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Badge variant="secondary">Counsellor</Badge>
                  <span className="font-medium">
                    {getDisplayName(assignmentToDelete.counselor)}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline">Student</Badge>
                  <span className="text-sm text-muted-foreground">
                    {getDisplayName(assignmentToDelete.student)}
                  </span>
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setAssignmentToDelete(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() =>
                assignmentToDelete &&
                handleDeleteAssignment(assignmentToDelete.id)
              }
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removing...
                </>
              ) : (
                "Remove Assignment"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
