"use client";

import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useTransition,
} from "react";
import AdminUniversityTable from "@/components/admin/universities/universities-table";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Loader2, Users, ArrowUpDown, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmationDialog } from "@/components/admin/universities/confirmation-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useDebounce } from "@/hooks/use-debounce";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "react-hot-toast";
import { AssignUserDialog } from "@/components/admin/universities/assign-user-dialog";
import { AddUniversityDialog } from "@/components/admin/universities/add-university-dialog";
import {
  getUniversitiesGrid,
  approveUniversities,
} from "@/lib/actions/admin/universities";

// Pagination state interface
interface PaginationState {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

// Status option interface
interface StatusOption {
  value: string;
  label: string;
  checked: boolean;
}

interface AssigneeOption {
  value: string;
  label: string;
  email: string;
  universityCount: number;
  checked: boolean;
}

export interface StateOption {
  value: string;
  label: string;
  checked: boolean;
  published: number;
  ready: number;
}

interface TransformedUniversity {
  id: string;
  slug: string;
  name: string;
  state: string;
  contact: {
    phone: string | null;
    email: string | null;
  };
  created_at: string;
  updated_at: string | null;
  status: string;
  university_group: string | null;
  created_by: string | null;
  assigned_to: string | null;
}

interface UniversitiesGridClientProps {
  initialStateOptions: StateOption[];
  initialGroupOptions: StatusOption[];
  initialAssigneeOptions: AssigneeOption[];
  initialInternalTagOptions: StatusOption[];
  currentUserId?: string;
}

export default function UniversitiesGridClient({
  initialStateOptions,
  initialGroupOptions,
  initialAssigneeOptions,
  initialInternalTagOptions,
  currentUserId,
}: UniversitiesGridClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedUniversityId, setSelectedUniversityId] = useState<
    string | null
  >(null);
  const [universities, setUniversities] = useState<TransformedUniversity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilterOpen, setStatusFilterOpen] = useState(false);
  const [programsFilterOpen, setProgramsFilterOpen] = useState(false);
  const [athleticsFilterOpen, setAthleticsFilterOpen] = useState(false);
  const [genderFilterOpen, setGenderFilterOpen] = useState(false);
  const [stateFilterOpen, setStateFilterOpen] = useState(false);
  const [groupFilterOpen, setGroupFilterOpen] = useState(false);
  const [assigneeFilterOpen, setAssigneeFilterOpen] = useState(false);
  const [internalTagFilterOpen, setInternalTagFilterOpen] = useState(false);
  const [statusFilterSearch, setStatusFilterSearch] = useState("");
  const [internalTagFilterSearch, setInternalTagFilterSearch] = useState("");
  // Row selection state
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
  // Track if all universities are selected (across all pages)
  const [selectAll, setSelectAll] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [isAddUniversityDialogOpen, setIsAddUniversityDialogOpen] = useState(false);
  // Status filter state
  const [statusOptions, setStatusOptions] = useState<StatusOption[]>([
    { value: "draft", label: "Draft/In Progress", checked: false },
    { value: "pending_approval", label: "Approval Pending", checked: false },
    { value: "published", label: "Published", checked: false },
    { value: "rejected", label: "Rejected", checked: false },
  ]);
  const [stateOptions, setStateOptions] =
    useState<StateOption[]>(initialStateOptions);
  const [groupOptions, setGroupOptions] =
    useState<StatusOption[]>(initialGroupOptions);
  const [internalTagOptions, setInternalTagOptions] = useState<StatusOption[]>(
    initialInternalTagOptions
  );
  const [assigneeOptions, setAssigneeOptions] = useState<AssigneeOption[]>(
    initialAssigneeOptions
  );
  const [programsOptions, setProgramsOptions] = useState([
    { value: "has_programs", label: "Has Programs", checked: false },
    { value: "has_no_programs", label: "Has No Programs", checked: false },
  ]);
  const [athleticsOptions, setAthleticsOptions] = useState([
    { value: "has_athletics", label: "Has Athletics", checked: false },
    { value: "has_no_athletics", label: "Has No Athletics", checked: false },
  ]);
  const [genderOptions, setGenderOptions] = useState([
    { value: "MALE", label: "Male Only", checked: false },
    { value: "FEMALE", label: "Female Only", checked: false },
    { value: "UNISEX", label: "Coeducational", checked: false },
  ]);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500);

  // Sorting state
  const [sortBy, setSortBy] = useState<"name" | "schoolSize" | "admissionRate">(
    "name"
  );

  // Handle localStorage persistence
  useEffect(() => {
    // Load from localStorage on mount
    const storedSelection = localStorage.getItem("selectedUniversities");
    const storedSelectAll = localStorage.getItem("selectAllUniversities");

    if (storedSelection) {
      try {
        const parsed = JSON.parse(storedSelection);
        setRowSelection(parsed);
      } catch (e) {
        console.error("Failed to parse stored selection:", e);
      }
    }

    if (storedSelectAll === "true") {
      setSelectAll(true);
    }

    setMounted(true);
  }, []);

  // Persist to localStorage whenever rowSelection changes (only after mount)
  useEffect(() => {
    if (mounted) {
      localStorage.setItem(
        "selectedUniversities",
        JSON.stringify(rowSelection)
      );
    }
  }, [rowSelection, mounted]);

  // Persist selectAll state
  useEffect(() => {
    if (mounted) {
      localStorage.setItem("selectAllUniversities", selectAll.toString());
    }
  }, [selectAll, mounted]);

  // Pagination state
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
    totalCount: 0,
    totalPages: 0,
  });

  const statusFilterString = useMemo(
    () => statusOptions.map((opt) => opt.checked).join(","),
    [statusOptions]
  );

  const stateFilterString = useMemo(
    () => stateOptions.find((opt) => opt.checked)?.value,
    [stateOptions]
  );

  const groupFilterString = useMemo(
    () => groupOptions.find((opt) => opt.checked)?.value,
    [groupOptions]
  );

  const assigneeFilterString = useMemo(
    () => assigneeOptions.find((opt) => opt.checked)?.value,
    [assigneeOptions]
  );

  const programsFilterString = useMemo(
    () => programsOptions.find((opt) => opt.checked)?.value,
    [programsOptions]
  );

  const athleticsFilterString = useMemo(
    () => athleticsOptions.find((opt) => opt.checked)?.value,
    [athleticsOptions]
  );

  const internalTagFilterString = useMemo(
    () =>
      internalTagOptions
        .filter((opt) => opt.checked)
        .map((opt) => opt.value)
        .join(","),
    [internalTagOptions]
  );

  const getFilteredStateOptions = useCallback(() => {
    return stateOptions.filter((option) => option.checked);
  }, [stateOptions]);

  const getFilteredGroupOptions = useCallback(() => {
    return groupOptions.filter((option) => option.checked);
  }, [groupOptions]);

  const getFilteredAssigneeOptions = useCallback(() => {
    return assigneeOptions.find((option) => option.checked);
  }, [assigneeOptions]);

  const getFilteredProgramsOptions = useCallback(() => {
    return programsOptions.filter((option) => option.checked);
  }, [programsOptions]);

  const getFilteredAthleticsOptions = useCallback(() => {
    return athleticsOptions.filter((option) => option.checked);
  }, [athleticsOptions]);

  const getFilteredGenderOptions = useCallback(() => {
    return genderOptions.filter((option) => option.checked);
  }, [genderOptions]);

  // Function to fetch universities with pagination and search
  const fetchUniversities = useCallback(
    async (
      pageIndex: number,
      pageSize: number,
      search?: string,
      sort?: "name" | "schoolSize" | "admissionRate"
    ) => {
      setIsLoading(true);
      setError(null);

      try {
        const skip = pageIndex * pageSize;

        // Build filter parameters
        const filters: any = {
          skip,
          limit: pageSize,
          sortBy: sort || "name",
        };

        // Add search parameter if it exists
        if (search && search.trim()) {
          filters.universityName = search.trim();
        }

        // Add state parameters if any state filters are selected
        const selectedStates = getFilteredStateOptions();
        if (selectedStates.length > 0) {
          filters.state = selectedStates.map((state) => state.value).join(",");
        }

        const selectedGroups = getFilteredGroupOptions();
        if (selectedGroups.length > 0) {
          filters.universityGroup = selectedGroups
            .map((group) => group.value)
            .join(",");
        }

        // Add assignee parameters if any assignee filters are selected
        const selectedAssignees = getFilteredAssigneeOptions();
        if (selectedAssignees) {
          filters.assignedTo = selectedAssignees.value;
        }

        // Add status parameters if any status filters are selected
        const selectedStatuses = statusOptions
          .filter((option) => option.checked)
          .map((option) => option.value);
        if (selectedStatuses.length > 0) {
          filters.status = selectedStatuses
            .map((status) => status.toUpperCase())
            .join(",");
        }

        const selectedPrograms = getFilteredProgramsOptions();
        if (selectedPrograms.length > 0) {
          const selectedValues = selectedPrograms.map((item) => item.value);
          if (selectedValues.includes("has_programs")) {
            filters.hasPrograms = true;
          } else if (selectedValues.includes("has_no_programs")) {
            filters.hasPrograms = false;
          }
        }

        const selectedAthletics = getFilteredAthleticsOptions();
        if (selectedAthletics.length > 0) {
          const selectedValues = selectedAthletics.map((item) => item.value);
          if (selectedValues.includes("has_athletics")) {
            filters.hasAthletics = true;
          } else if (selectedValues.includes("has_no_athletics")) {
            filters.hasAthletics = false;
          }
        }

        // Add gender parameters if any gender filters are selected
        const selectedGenders = getFilteredGenderOptions();
        if (selectedGenders.length > 0) {
          filters.gender = selectedGenders.map((item) => item.value).join(",");
        }

        // Add internal tags parameters if any tags are selected
        const selectedInternalTags = internalTagOptions.filter(
          (opt) => opt.checked
        );
        if (selectedInternalTags.length > 0) {
          filters.internalTags = selectedInternalTags
            .map((tag) => tag.value)
            .join(",");
        }

        const responseData = await getUniversitiesGrid(filters);
        const { results, total_count, total_pages } = responseData;

        // Transform the data to match your table structure
        const transformedData: TransformedUniversity[] = results.map(
          (university: any) => ({
            id: university.id,
            slug: university.slug || "",
            name: university.name,
            state: university.state,
            contact: {
              phone: university.contact_phone,
              email: university.contact_email,
            },
            created_at: university.created_at,
            updated_at: university.updated_at,
            status: university.status
              ? university.status.toLowerCase()
              : "draft/in_progress",
            university_group: university.university_group,
            created_by: university.created_by,
            assigned_to: university.assigned_to,
          })
        );

        setUniversities(transformedData);

        setPagination((prev) => ({
          ...prev,
          totalCount: total_count,
          totalPages: total_pages,
        }));

        setRowSelection({});
        setSelectAll(false);
        localStorage.removeItem("selectedUniversities");
        localStorage.removeItem("selectAllUniversities");
      } catch (err) {
        console.error("Failed to fetch colleges:", err);
        setError(
          err instanceof Error ? err.message : "An unknown error occurred"
        );
      } finally {
        setIsLoading(false);
      }
    },
    [
      getFilteredStateOptions,
      getFilteredGroupOptions,
      getFilteredAssigneeOptions,
      getFilteredProgramsOptions,
      getFilteredAthleticsOptions,
      statusOptions,
      internalTagOptions,
    ]
  );

  // Effect for search changes
  useEffect(() => {
    setPagination((prev) => {
      if (prev.pageIndex === 0) return prev;
      return {
        ...prev,
        pageIndex: 0,
      };
    });
  }, [
    debouncedSearchQuery,
    stateFilterString,
    groupFilterString,
    internalTagFilterString,
    statusFilterString,
    assigneeFilterString,
    programsFilterString,
    athleticsFilterString,
    sortBy,
  ]);

  useEffect(() => {
    fetchUniversities(
      pagination.pageIndex,
      pagination.pageSize,
      debouncedSearchQuery,
      sortBy
    );
  }, [
    fetchUniversities,
    pagination.pageIndex,
    pagination.pageSize,
    debouncedSearchQuery,
    statusFilterString,
    stateFilterString,
    groupFilterString,
    internalTagFilterString,
    assigneeFilterString,
    programsFilterString,
    athleticsFilterString,
    sortBy,
  ]);

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({
      ...prev,
      pageIndex: newPage,
    }));
  };

  const handleSearch = (value: string) => {
    setSearchQuery(value.toLowerCase());
  };

  const handleStateFilterChange = (value: string, checked: boolean) => {
    setStateOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const handleGroupFilterChange = (value: string) => {
    setGroupOptions((prev) =>
      prev.map((option) => ({ ...option, checked: option.value === value }))
    );
  };

  const handleInternalTagFilterChange = (value: string, checked: boolean) => {
    setInternalTagOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const handleAssigneeFilterChange = (value: string, checked: boolean) => {
    setAssigneeOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const handleProgramsFilterChange = (value: string, checked: boolean) => {
    setProgramsOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const handleAthleticsFilterChange = (value: string, checked: boolean) => {
    setAthleticsOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const handleGenderFilterChange = (value: string, checked: boolean) => {
    setGenderOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  const clearStateFilters = () => {
    setStateOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearGroupFilters = () => {
    setGroupOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearInternalTagFilters = () => {
    setInternalTagOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearAssigneeFilters = () => {
    setAssigneeOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearProgramsFilters = () => {
    setProgramsOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearAthleticsFilters = () => {
    setAthleticsOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  const clearGenderFilters = () => {
    setGenderOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  // Calculate active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (statusOptions.some((opt) => opt.checked)) count++;
    if (stateOptions.some((opt) => opt.checked)) count++;
    if (groupOptions.some((opt) => opt.checked)) count++;
    if (internalTagOptions.some((opt) => opt.checked)) count++;
    if (assigneeOptions.some((opt) => opt.checked)) count++;
    if (programsOptions.some((opt) => opt.checked)) count++;
    if (athleticsOptions.some((opt) => opt.checked)) count++;
    if (genderOptions.some((opt) => opt.checked)) count++;
    return count;
  }, [
    statusOptions,
    stateOptions,
    groupOptions,
    internalTagOptions,
    assigneeOptions,
    programsOptions,
    athleticsOptions,
  ]);

  // Function to get filtered status options
  const getFilteredStatusOptions = useCallback(() => {
    return statusOptions.filter((option) =>
      option.label.toLowerCase().includes(statusFilterSearch.toLowerCase())
    );
  }, [statusOptions, statusFilterSearch]);

  // Function to get filtered internal tag options
  const getFilteredInternalTagOptions = useCallback(() => {
    return internalTagOptions.filter((option) =>
      option.label.toLowerCase().includes(internalTagFilterSearch.toLowerCase())
    );
  }, [internalTagOptions, internalTagFilterSearch]);

  const handleEdit = (id: string, slug: string) => {
    router.push(`/admin/universities/${slug}`);
  };

  const openDeleteDialog = (id: string) => {
    setSelectedUniversityId(id);
    setIsDeleteDialogOpen(true);
  };

  const handleView = (id: string, slug: string) => {
    router.push(`/admin/universities/${slug}?view=true`);
  };

  // Handle status filter checkbox change
  const handleStatusFilterChange = (value: string, checked: boolean) => {
    setStatusOptions((prev) =>
      prev.map((option) =>
        option.value === value ? { ...option, checked } : option
      )
    );
  };

  // Clear all status filters
  const clearStatusFilters = () => {
    setStatusOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  // Clear all filters at once
  const clearAllFilters = () => {
    setStatusOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setStateOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setGroupOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setInternalTagOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setAssigneeOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setProgramsOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setAthleticsOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
    setGenderOptions((prev) =>
      prev.map((option) => ({ ...option, checked: false }))
    );
  };

  // Function to handle approving a university
  const handleApprove = (id: string) => {
    startTransition(async () => {
      try {
        await approveUniversities([id]);
        toast.success("The university has been Published successfully.");
        fetchUniversities(
          pagination.pageIndex,
          pagination.pageSize,
          debouncedSearchQuery,
          sortBy
        );
      } catch (error) {
        console.error("Error approving university:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Failed to approve university. Please try again."
        );
      }
    });
  };

  // Function to handle rejecting a university
  const handleReject = (id: string) => {
    setUniversities((prev) =>
      prev.map((uni) => (uni.id === id ? { ...uni, status: "rejected" } : uni))
    );
    toast.error("The university has been rejected.");
  };

  // Get selected university IDs
  const getSelectedUniversityIds = (): string[] => {
    return Object.keys(rowSelection)
      .map((index) => {
        const university = universities[Number.parseInt(index)];
        return university.id;
      })
      .filter(Boolean);
  };

  // Handle assign success
  const handleAssignSuccess = () => {
    // Clear selection after successful assignment
    setRowSelection({});
    setSelectAll(false);
    localStorage.removeItem("selectedUniversities");
    localStorage.removeItem("selectAllUniversities");

    fetchUniversities(
      pagination.pageIndex,
      pagination.pageSize,
      debouncedSearchQuery,
      sortBy
    );
  };

  // Define the columns for your university table
  const columns: ColumnDef<TransformedUniversity, any>[] = useMemo(
    () => [
      {
        id: "select",
        header: ({ table }) => {
          const currentPageSelected =
            table.getIsAllPageRowsSelected() ||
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
              aria-label="Select all"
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
      },
      {
        accessorKey: "name",
        header: "College Name",
        cell: ({ row }) => (
          <div
            className="font-medium cursor-pointer truncate"
            onClick={() =>
              window.open(`/admin/universities/${row.original.slug}`, "_blank")
            }
            title={row.original.name}
          >
            {row.original.name}
          </div>
        ),
      },
      {
        accessorKey: "state",
        header: "State",
        cell: ({ row }) => (
          <div className="text-muted-foreground">{row.original.state}</div>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const status = row.original.status;
          const createdAt = row.original.created_at;
          const updatedAt = row.original.updated_at;

          const displayStatus =
            status?.toUpperCase() === "DRAFT" && createdAt && updatedAt
              ? "In Progress"
              : status.charAt(0).toUpperCase() + status.slice(1);
          let statusClass = "";

          switch (status) {
            case "draft":
              statusClass = "bg-gray-100 text-gray-800";
              break;
            case "pending_approval":
              statusClass = "bg-yellow-100 text-yellow-800";
              break;
            case "published":
              statusClass = "bg-green-100 text-green-800";
              break;
            case "rejected":
              statusClass = "bg-red-100 text-red-800";
              break;
            default:
              statusClass = "bg-gray-100 text-gray-800";
          }

          return (
            <div
              className={`px-2 py-1 rounded-sm text-xs font-medium inline-block ${statusClass}`}
            >
              {displayStatus.split("_").join(" ")}
            </div>
          );
        },
      },
      {
        accessorKey: "updated_at",
        header: "Updated At",
        cell: ({ row }) => (
          <div
            className="text-muted-foreground text-xs"
            title={row.original.updated_at || ""}
          >
            {row.original.updated_at
              ? new Date(row.original.updated_at).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "2-digit",
                })
              : "N/A"}
          </div>
        ),
      },
      {
        accessorKey: "assigned_to",
        header: "Assigned To",
        cell: ({ row }) => (
          <div
            className="text-muted-foreground truncate"
            title={row.original.assigned_to || ""}
          >
            {row.original.assigned_to || "Unassigned"}
          </div>
        ),
      },
    ],
    [selectAll]
  );

  // Loading state for initial load
  if (isLoading && pagination.pageIndex === 0 && !debouncedSearchQuery) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Loading colleges...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col justify-center items-center h-64 text-red-500">
        <p className="mb-4">Error: {error}</p>
        <Button
          variant="outline"
          onClick={() =>
            fetchUniversities(
              pagination.pageIndex,
              pagination.pageSize,
              debouncedSearchQuery,
              sortBy
            )
          }
        >
          Retry
        </Button>
      </div>
    );
  }

  // Calculate selected count
  const selectedCount = selectAll
    ? pagination.totalCount
    : Object.keys(rowSelection).length;

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
            <Select
              value={sortBy}
              onValueChange={(value: "name" | "schoolSize" | "admissionRate") =>
                setSortBy(value)
              }
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Sort by..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Alphabetically</SelectItem>
                <SelectItem value="schoolSize">School Size</SelectItem>
                <SelectItem value="admissionRate">Acceptance Rate</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsAddUniversityDialogOpen(true)}
              className="flex items-center gap-2"
              variant="default"
            >
              <Plus className="h-4 w-4" />
              Add University
            </Button>
            {selectedCount > 0 && (
              <Button
                onClick={() => setIsAssignDialogOpen(true)}
                className="flex items-center gap-2"
              >
                <Users className="h-4 w-4" />
                Assign {selectedCount}{" "}
                {selectedCount === 1 ? "College" : "Colleges"}
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <AdminUniversityTable
            columns={columns}
            data={universities}
            onSearch={handleSearch}
            searchValue={searchQuery}
            totalCount={pagination.totalCount}
            statusOptions={statusOptions}
            programsOptions={programsOptions}
            athleticsOptions={athleticsOptions}
            genderOptions={genderOptions}
            stateOptions={stateOptions}
            groupOptions={groupOptions}
            internalTagOptions={internalTagOptions}
            assigneeOptions={assigneeOptions}
            handleStateFilterChange={handleStateFilterChange}
            clearStateFilters={clearStateFilters}
            handleGroupFilterChange={handleGroupFilterChange}
            clearGroupFilters={clearGroupFilters}
            handleInternalTagFilterChange={handleInternalTagFilterChange}
            clearInternalTagFilters={clearInternalTagFilters}
            handleAssigneeFilterChange={handleAssigneeFilterChange}
            clearAssigneeFilters={clearAssigneeFilters}
            stateFilterOpen={stateFilterOpen}
            setStateFilterOpen={setStateFilterOpen}
            groupFilterOpen={groupFilterOpen}
            setGroupFilterOpen={setGroupFilterOpen}
            internalTagFilterOpen={internalTagFilterOpen}
            setInternalTagFilterOpen={setInternalTagFilterOpen}
            assigneeFilterOpen={assigneeFilterOpen}
            setAssigneeFilterOpen={setAssigneeFilterOpen}
            statusFilterOpen={statusFilterOpen}
            programsFilterOpen={programsFilterOpen}
            athleticsFilterOpen={athleticsFilterOpen}
            genderFilterOpen={genderFilterOpen}
            setStatusFilterOpen={setStatusFilterOpen}
            setProgramsFilterOpen={setProgramsFilterOpen}
            setAthleticsFilterOpen={setAthleticsFilterOpen}
            setGenderFilterOpen={setGenderFilterOpen}
            statusFilterSearch={statusFilterSearch}
            setStatusFilterSearch={setStatusFilterSearch}
            internalTagFilterSearch={internalTagFilterSearch}
            setInternalTagFilterSearch={setInternalTagFilterSearch}
            handleStatusFilterChange={handleStatusFilterChange}
            handleProgramsFilterChange={handleProgramsFilterChange}
            handleAthleticsFilterChange={handleAthleticsFilterChange}
            handleGenderFilterChange={handleGenderFilterChange}
            clearStatusFilters={clearStatusFilters}
            clearProgramsFilters={clearProgramsFilters}
            clearAthleticsFilters={clearAthleticsFilters}
            clearGenderFilters={clearGenderFilters}
            clearAllFilters={clearAllFilters}
            getFilteredStatusOptions={getFilteredStatusOptions}
            getFilteredInternalTagOptions={getFilteredInternalTagOptions}
            activeFiltersCount={activeFiltersCount}
            rowSelection={rowSelection}
            setRowSelection={setRowSelection}
          />

          {/* Server-side pagination controls */}
          <div className="flex items-center justify-between mt-4">
            <div className="text-sm text-muted-foreground">
              Showing {pagination.pageIndex * pagination.pageSize + 1} to{" "}
              {Math.min(
                (pagination.pageIndex + 1) * pagination.pageSize,
                pagination.totalCount
              )}{" "}
              of {pagination.totalCount} entries
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(pagination.pageIndex - 1)}
                disabled={pagination.pageIndex === 0 || isLoading}
                className="h-8 px-4"
              >
                Previous
              </Button>
              <div className="flex items-center justify-center text-sm">
                Page {pagination.pageIndex + 1} of {pagination.totalPages || 1}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(pagination.pageIndex + 1)}
                disabled={
                  pagination.pageIndex >= pagination.totalPages - 1 || isLoading
                }
                className="h-8 px-4"
              >
                {isLoading ? (
                  <span className="flex items-center">
                    <Loader2 className="h-3 w-3 animate-spin mr-2" />
                    Loading...
                  </span>
                ) : (
                  "Next"
                )}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>

      {isDeleteDialogOpen && selectedUniversityId && (
        <ConfirmationDialog
          isOpen={isDeleteDialogOpen}
          onClose={() => setIsDeleteDialogOpen(false)}
          onConfirm={() => {
            setIsDeleteDialogOpen(false);
          }}
          title="Delete College"
          description="Are you sure you want to delete this college? This action cannot be undone."
        />
      )}

      {isAssignDialogOpen && (
        <AssignUserDialog
          isOpen={isAssignDialogOpen}
          onClose={() => setIsAssignDialogOpen(false)}
          selectedUniversities={getSelectedUniversityIds()}
          selectAll={selectAll}
          filters={{
            universityName: debouncedSearchQuery || undefined,
            status:
              statusOptions
                .filter((opt) => opt.checked)
                .map((opt) => opt.value.toUpperCase())
                .join(",") || undefined,
            state:
              stateOptions
                .filter((opt) => opt.checked)
                .map((opt) => opt.value)
                .join(",") || undefined,
            assignedTo:
              assigneeOptions.find((opt) => opt.checked)?.value || undefined,
            universityGroup:
              groupOptions.find((opt) => opt.checked)?.value || undefined,
            internalTags:
              internalTagOptions
                .filter((opt) => opt.checked)
                .map((opt) => opt.value)
                .join(",") || undefined,
            hasPrograms: programsOptions.find(
              (opt) => opt.checked && opt.value === "has_programs"
            )
              ? true
              : programsOptions.find(
                    (opt) => opt.checked && opt.value === "has_no_programs"
                  )
                ? false
                : undefined,
            hasAthletics: athleticsOptions.find(
              (opt) => opt.checked && opt.value === "has_athletics"
            )
              ? true
              : athleticsOptions.find(
                    (opt) => opt.checked && opt.value === "has_no_athletics"
                  )
                ? false
                : undefined,
          }}
          selectedCount={selectedCount}
          onAssignSuccess={handleAssignSuccess}
        />
      )}
      {isAddUniversityDialogOpen && (
        <AddUniversityDialog
          isOpen={isAddUniversityDialogOpen}
          onClose={() => setIsAddUniversityDialogOpen(false)}
          stateOptions={stateOptions}
          onSuccess={() => {
            router.refresh();
            fetchUniversities(
              pagination.pageIndex,
              pagination.pageSize,
              debouncedSearchQuery,
              sortBy
            );
          }}
        />
      )}
    </Card>
  );
}
