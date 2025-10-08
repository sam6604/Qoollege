export default function WIP() {
  return <div>WIP</div>;
}

// "use client";

// import { useState, useEffect, useMemo, useCallback } from "react";
// import AdminUniversityTable from "@/components/admin/universities/universities-table";
// import type { ColumnDef } from "@tanstack/react-table";
// import { Button } from "@/components/ui/button";
// import { Loader2, Users } from "lucide-react";
// import { useRouter } from "next/navigation";
// import { ConfirmationDialog } from "@/components/admin/universities/confirmation-dialog";
// import {
//   Card,
//   CardContent,
//   CardDescription,
//   CardHeader,
//   CardTitle,
// } from "@/components/ui/card";
// import { useDebounce } from "@/hooks/use-debounce";
// import { Checkbox } from "@/components/ui/checkbox";
// import { toast } from "react-hot-toast";
// import { fetchWithAuth } from "@/lib/api";
// import { AssignUserDialog } from "@/components/admin/universities/assign-user-dialog";
// import { User } from "@/types/user";
// import { useSession } from "next-auth/react";
// import { ApiResponse, TransformedUniversity } from "@/types/essay-genie";
// import { useQuery } from "@tanstack/react-query";
// import { UniversityStatesResponse } from "@/types/admin-universtiy";

// // Pagination state interface
// interface PaginationState {
//   pageIndex: number;
//   pageSize: number;
//   totalCount: number;
//   totalPages: number;
// }
// // Status option interface
// interface StatusOption {
//   value: string;
//   label: string;
//   checked: boolean;
// }

// interface StateOption {
//   value: string;
//   label: string;
//   checked: boolean;
//   published: number;
//   ready: number;
// }

// export default function University() {
//   const router = useRouter();
//   const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
//   const [selectedUniversityId, setSelectedUniversityId] = useState<
//     string | null
//   >(null);
//   const [universities, setUniversities] = useState<TransformedUniversity[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
//   const [error, setError] = useState<string | null>(null);
//   const [statusFilterOpen, setStatusFilterOpen] = useState(false);
//   const [programsFilterOpen, setProgramsFilterOpen] = useState(false);
//   const [athleticsFilterOpen, setAthleticsFilterOpen] = useState(false);
//   const [stateFilterOpen, setStateFilterOpen] = useState(false);
//   const [groupFilterOpen, setGroupFilterOpen] = useState(false);
//   const [assigneeFilterOpen, setAssigneeFilterOpen] = useState(false);
//   const [statusFilterSearch, setStatusFilterSearch] = useState("");
//   // Row selection state
//   const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({});
//   const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
//   // Status filter state
//   const [statusOptions, setStatusOptions] = useState<StatusOption[]>([
//     { value: "draft", label: "Draft", checked: false },
//     { value: "pending_approval", label: "Approval Pending", checked: false },
//     { value: "published", label: "Published", checked: false },
//     { value: "rejected", label: "Rejected", checked: false },
//   ]);
//   const [stateOptions, setStateOptions] = useState<StateOption[]>([]);
//   const [groupOptions, setGroupOptions] = useState<StatusOption[]>([]);
//   const [assigneeOptions, setAssigneeOptions] = useState<StatusOption[]>([]);
//   const { data: session } = useSession();
//   const [programsOptions, setProgramsOptions] = useState([
//     { value: "has_programs", label: "Has Programs", checked: false },
//     { value: "has_no_programs", label: "Has No Programs", checked: false },
//   ]);
//   const [athleticsOptions, setAthleticsOptions] = useState([
//     { value: "has_athletics", label: "Has Athletics", checked: false },
//     { value: "has_no_athletics", label: "Has No Athletics", checked: false },
//   ]);

//   // Search state
//   const [searchQuery, setSearchQuery] = useState("");
//   const debouncedSearchQuery = useDebounce(searchQuery, 500); // 500ms debounce

//   // Pagination state
//   const [pagination, setPagination] = useState<PaginationState>({
//     pageIndex: 0,
//     pageSize: 10,
//     totalCount: 0,
//     totalPages: 0,
//   });

//   const statusFilterString = useMemo(
//     () => statusOptions.map((opt) => opt.checked).join(","),
//     [statusOptions]
//   );

//   const stateFilterString = useMemo(
//     () => stateOptions.find((opt) => opt.checked)?.value,
//     [stateOptions]
//   );

//   const groupFilterString = useMemo(
//     () => groupOptions.find((opt) => opt.checked)?.value,
//     [groupOptions]
//   );

//   const assigneeFilterString = useMemo(
//     () => assigneeOptions.find((opt) => opt.checked)?.value,
//     [assigneeOptions]
//   );

//   const programsFilterString = useMemo(
//     () => programsOptions.find((opt) => opt.checked)?.value,
//     [programsOptions]
//   );

//   const athleticsFilterString = useMemo(
//     () => athleticsOptions.find((opt) => opt.checked)?.value,
//     [athleticsOptions]
//   );

//   const { data: groupsData, isLoading: isGroupsLoading } = useQuery({
//     queryKey: ["groupsData"],
//     queryFn: async () => {
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/university-groups`
//         );
//         if (!response.ok) {
//           throw new Error("Failed to fetch university groups");
//         }
//         const data = await response.json();

//         return data;
//       } catch (error) {
//         console.error("Error fetching groups:", error);
//         throw new Error("Failed to fetch university groups");
//       }
//     },
//   });

//   const { data: statesData, isLoading: isStatesLoading } = useQuery<
//     UniversityStatesResponse[]
//   >({
//     queryKey: ["states"],
//     queryFn: async () => {
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/states`
//         );
//         if (!response.ok) {
//           throw new Error("Failed to fetch states");
//         }
//         const data = await response.json();

//         return data;
//       } catch (error) {
//         console.error("Error fetching states:", error);
//         throw new Error("Failed to fetch states");
//       }
//     },
//   });

//   const countStatuses = useCallback((data: TransformedUniversity[]) => {
//     return data.reduce(
//       (acc, uni) => {
//         acc[uni.status] = (acc[uni.status] || 0) + 1;
//         return acc;
//       },
//       {} as Record<string, number>
//     );
//   }, []);

//   const getFilteredStateOptions = useCallback(() => {
//     return stateOptions.filter((option) => option.checked);
//   }, [stateOptions]);

//   const getFilteredGroupOptions = useCallback(() => {
//     return groupOptions.filter((option) => option.checked);
//   }, [groupOptions]);

//   const getFilteredAssigneeOptions = useCallback(() => {
//     return assigneeOptions.find((option) => option.checked);
//   }, [assigneeOptions]);

//   const getFilteredProgramsOptions = useCallback(() => {
//     return programsOptions.filter((option) => option.checked);
//   }, [programsOptions]);

//   const getFilteredAthleticsOptions = useCallback(() => {
//     return athleticsOptions.filter((option) => option.checked);
//   }, [athleticsOptions]);

//   // Function to fetch universities with pagination and search
//   const fetchUniversities = useCallback(
//     async (pageIndex: number, pageSize: number, search?: string) => {
//       setIsLoading(true);
//       setError(null);

//       try {
//         const skip = pageIndex * pageSize;
//         let url = `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/grid?skip=${skip}&limit=${pageSize}`;

//         // Add search parameter if it exists
//         if (search && search.trim()) {
//           url += `&university_name=${encodeURIComponent(search.trim())}`;
//         }

//         // Add state parameters if any state filters are selected
//         const selectedStates = getFilteredStateOptions();
//         if (selectedStates.length > 0) {
//           const stateParams = selectedStates
//             .map((state) => state.value)
//             .join(",");
//           url += `&state=${encodeURIComponent(stateParams)}`;
//         }

//         const selectedGroups = getFilteredGroupOptions();
//         if (selectedGroups.length > 0) {
//           const groupParams = selectedGroups
//             .map((group) => group.value)
//             .join(",");
//           url += `&university_group=${encodeURIComponent(groupParams)}`;
//         }

//         // Add assignee parameters if any assignee filters are selected
//         const selectedAssignees = getFilteredAssigneeOptions();
//         if (selectedAssignees) {
//           const assigneeParams = selectedAssignees.value;
//           url += `&assigned_to=${encodeURIComponent(assigneeParams)}`;
//         }
//         // Add status parameters if any status filters are selected
//         const selectedStatuses = statusOptions
//           .filter((option) => option.checked)
//           .map((option) => option.value);
//         if (selectedStatuses.length > 0) {
//           // Convert status values to uppercase to match API expectations (e.g., "draft" -> "DRAFT")
//           const statusParams = selectedStatuses
//             .map((status) => status.toUpperCase())
//             .join(",");
//           url += `&status=${encodeURIComponent(statusParams)}`;
//         }

//         const selectedPrograms = getFilteredProgramsOptions();
//         if (selectedPrograms.length > 0) {
//           const selectedValues = selectedPrograms.map((item) => item.value);
//           if (selectedValues.includes("has_programs")) {
//             url += `&has_programs=true`;
//           } else if (selectedValues.includes("has_no_programs")) {
//             url += `&has_programs=false`;
//           }
//         }

//         const selectedAthletics = getFilteredAthleticsOptions();
//         if (selectedAthletics.length > 0) {
//           const selectedValues = selectedAthletics.map((item) => item.value);
//           // Convert status values to uppercase to match API expectations (e.g., "draft" -> "DRAFT")
//           if (selectedValues.includes("has_athletics")) {
//             url += `&has_athletics=true`;
//           } else if (selectedValues.includes("has_no_athletics")) {
//             url += `&has_athletics=false`;
//           }
//         }

//         const response = await fetchWithAuth(url);

//         if (!response.ok) {
//           throw new Error(`Error fetching colleges: ${response.status}`);
//         }

//         // Parse the response data with the new structure
//         const responseData: ApiResponse = await response.json();
//         const { results, total_count, total_pages } = responseData;

//         // Transform the data to match your table structure
//         const transformedData: TransformedUniversity[] = results.map(
//           (university) => ({
//             id: university.id,

//             name: university.name,
//             state: university.state,
//             contact: {
//               phone: university.contact_phone,
//               email: university.contact_email,
//             },
//             created_at: university.created_at,
//             updated_at: university.updated_at,
//             status: university.status
//               ? university.status.toLowerCase()
//               : "draft",
//             university_group: university.university_group,
//             created_by: university.created_by,
//             assigned_to: university.assigned_to,
//           })
//         );

//         // Count statuses for the filter
//         const statusCounts = countStatuses(transformedData);

//         // Update status options with counts
//         // setStatusOptions((prev) =>
//         //   prev.map((option) => ({
//         //     ...option,
//         //     count: statusCounts[option.value] || 0,
//         //   })),
//         // )

//         setUniversities(transformedData);

//         setPagination((prev) => ({
//           ...prev,
//           totalCount: total_count,
//           totalPages: total_pages,
//         }));

//         setRowSelection({});
//       } catch (err) {
//         console.error("Failed to fetch colleges:", err);
//         setError(
//           err instanceof Error ? err.message : "An unknown error occurred"
//         );
//       } finally {
//         setIsLoading(false);
//       }
//     },
//     [
//       getFilteredStateOptions,
//       getFilteredGroupOptions,
//       getFilteredAssigneeOptions,
//       getFilteredProgramsOptions,
//       getFilteredAthleticsOptions,
//       statusOptions,
//       countStatuses,
//     ]
//   );

//   useEffect(() => {
//     if (statesData?.length === 0) return;

//     if (statesData) {
//       setStateOptions((prev) =>
//         statesData.map((state) => {
//           const existing = prev.find((opt) => opt.value === state.abb);
//           return {
//             value: state.abb,
//             label: state.state,
//             checked: existing?.checked ?? false,
//             published: state.published,
//             ready: state.ready,
//           };
//         })
//       );
//     }
//   }, [statesData]);

//   useEffect(() => {
//     if (groupsData?.length === 0) return;
//     if (groupsData) {
//       setGroupOptions((prev) =>
//         groupsData.map((group: string) => {
//           const existing = prev.find((opt) => opt.value === group);
//           return {
//             value: group,
//             label: group,
//             checked: existing?.checked ?? false,
//           };
//         })
//       );
//     }
//   }, [groupsData]);

//   useEffect(() => {
//     const fetchUsers = async () => {
//       setIsLoading(true);
//       try {
//         const response = await fetchWithAuth(
//           `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/users/grid?skip=0&limit=100&role=STAFF`,
//           {
//             method: "GET",
//           }
//         );

//         if (!response.ok) {
//           throw new Error("Failed to fetch users");
//         }

//         const result = await response.json();
//         setAssigneeOptions(
//           result.data.map((user: User) => ({
//             value: user.id,
//             label: `${user.first_name || "Unnamed"} ${
//               user.last_name || "User"
//             }`,
//             checked: user.id === session?.user?.sub,
//           }))
//         );
//       } catch (error) {
//         console.error("Error fetching users:", error);
//         toast.error("Failed to load users. Please try again.");
//       } finally {
//         setIsLoading(false);
//       }
//     };
//     if (session?.user?.sub) {
//       fetchUsers();
//     }
//   }, [session?.user?.sub]);

//   // Effect for search changes
//   useEffect(() => {
//     // Reset to first page when search or status filter changes
//     setPagination((prev) => {
//       if (prev.pageIndex === 0) return prev; // 🔐 Prevent unnecessary update
//       return {
//         ...prev,
//         pageIndex: 0,
//       };
//     });
//   }, [
//     debouncedSearchQuery,
//     stateFilterString,
//     groupFilterString,
//     statusFilterString,
//     assigneeFilterString,
//     programsFilterString,
//     athleticsFilterString,
//   ]);

//   useEffect(() => {
//     fetchUniversities(
//       pagination.pageIndex,
//       pagination.pageSize,
//       debouncedSearchQuery
//     );
//   }, [
//     fetchUniversities,
//     pagination.pageIndex,
//     pagination.pageSize,
//     debouncedSearchQuery,
//     statusFilterString,
//     stateFilterString,
//     groupFilterString,
//     assigneeFilterString,
//     programsFilterString,
//     athleticsFilterString,
//   ]);

//   const handlePageChange = (newPage: number) => {
//     setPagination((prev) => ({
//       ...prev,
//       pageIndex: newPage,
//     }));
//   };

//   const handleSearch = (value: string) => {
//     setSearchQuery(value.toLowerCase());
//   };

//   const handleStateFilterChange = (value: string, checked: boolean) => {
//     setStateOptions((prev) =>
//       prev.map((option) =>
//         option.value === value ? { ...option, checked } : option
//       )
//     );
//   };

//   const handleGroupFilterChange = (value: string) => {
//     setGroupOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: option.value === value }))
//     );
//   };

//   const handleAssigneeFilterChange = (value: string, checked: boolean) => {
//     setAssigneeOptions((prev) =>
//       prev.map((option) =>
//         option.value === value ? { ...option, checked } : option
//       )
//     );
//   };

//   const handleProgramsFilterChange = (value: string, checked: boolean) => {
//     setProgramsOptions((prev) =>
//       prev.map((option) =>
//         option.value === value ? { ...option, checked } : option
//       )
//     );
//   };
//   const handleAthleticsFilterChange = (value: string, checked: boolean) => {
//     setAthleticsOptions((prev) =>
//       prev.map((option) =>
//         option.value === value ? { ...option, checked } : option
//       )
//     );
//   };

//   const clearStateFilters = () => {
//     setStateOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   const clearGroupFilters = () => {
//     setGroupOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   const clearAssigneeFilters = () => {
//     setAssigneeOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   const clearProgramsFilters = () => {
//     setProgramsOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   const clearAthleticsFilters = () => {
//     setAthleticsOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   // Calculate active filters count
//   const activeFiltersCount = useMemo(() => {
//     let count = 0;
//     if (statusOptions.some((opt) => opt.checked)) count++;
//     if (stateOptions.some((opt) => opt.checked)) count++;
//     if (groupOptions.some((opt) => opt.checked)) count++;
//     if (assigneeOptions.some((opt) => opt.checked)) count++;
//     if (programsOptions.some((opt) => opt.checked)) count++;
//     if (athleticsOptions.some((opt) => opt.checked)) count++;
//     return count;
//   }, [
//     statusOptions,
//     stateOptions,
//     groupOptions,
//     assigneeOptions,
//     programsOptions,
//     athleticsOptions,
//   ]);

//   // Function to get filtered status options
//   const getFilteredStatusOptions = useCallback(() => {
//     return statusOptions.filter((option) =>
//       option.label.toLowerCase().includes(statusFilterSearch.toLowerCase())
//     );
//   }, [statusOptions, statusFilterSearch]);

//   const handleEdit = (id: string) => {
//     router.push(`/admin/universities/${id}`);
//   };

//   const openDeleteDialog = (id: string) => {
//     setSelectedUniversityId(id);
//     setIsDeleteDialogOpen(true);
//   };

//   const handleView = (id: string) => {
//     router.push(`/admin/universities/${id}?view=true`);
//   };

//   // Handle status filter checkbox change
//   const handleStatusFilterChange = (value: string, checked: boolean) => {
//     setStatusOptions((prev) =>
//       prev.map((option) =>
//         option.value === value ? { ...option, checked } : option
//       )
//     );
//   };

//   // Clear all status filters
//   const clearStatusFilters = () => {
//     setStatusOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   // Clear all filters at once
//   const clearAllFilters = () => {
//     setStatusOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//     setStateOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//     setGroupOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//     setAssigneeOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//     setProgramsOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//     setAthleticsOptions((prev) =>
//       prev.map((option) => ({ ...option, checked: false }))
//     );
//   };

//   // Function to handle approving a university
//   const handleApprove = async (id: string) => {
//     try {
//       // Make the API call to approve the university
//       const response = await fetchWithAuth(
//         `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/university/approve`,
//         {
//           method: "POST",
//           body: JSON.stringify([id]), // Send the ID as an array as required by the API
//         }
//       );

//       if (!response.ok) {
//         const errorData = await response.text();
//         console.error("Error approving university:", errorData);
//         throw new Error("Failed to approve university");
//       }

//       // Parse the response
//       const result = await response.json();

//       // Update the university status in the local state
//       setUniversities((prev) =>
//         prev.map((uni) =>
//           uni.id === id ? { ...uni, status: "Published" } : uni
//         )
//       );

//       // Show success toast with the message from the API or a default message
//       toast.success(
//         result.message || "The university has been Published successfully."
//       );

//       // Refresh the data to get the updated status
//       fetchUniversities(
//         pagination.pageIndex,
//         pagination.pageSize,
//         debouncedSearchQuery
//       );
//     } catch (error) {
//       console.error("Error approving university:", error);
//       toast.error(
//         error instanceof Error
//           ? error.message
//           : "Failed to approve university. Please try again."
//       );
//     }
//   };

//   // Function to handle rejecting a university
//   const handleReject = (id: string) => {
//     // Update the university status in the local state
//     setUniversities((prev) =>
//       prev.map((uni) => (uni.id === id ? { ...uni, status: "rejected" } : uni))
//     );

//     // Show error toast with the correct implementation
//     toast.error("The university has been rejected.");

//     // In a real implementation, you would make an API call here
//   };

//   // Get selected university IDs
//   const getSelectedUniversityIds = (): string[] => {
//     return Object.keys(rowSelection)
//       .map((index) => {
//         const university = universities[Number.parseInt(index)];
//         return university.id;
//       })
//       .filter(Boolean);
//   };

//   // Handle assign success
//   const handleAssignSuccess = () => {
//     // Refresh the data to get the updated assignments
//     fetchUniversities(
//       pagination.pageIndex,
//       pagination.pageSize,
//       debouncedSearchQuery
//     );
//   };

//   // Define the columns for your university table
//   const columns: ColumnDef<TransformedUniversity, any>[] = [
//     {
//       id: "select",
//       header: ({ table }) => (
//         <Checkbox
//           checked={
//             table.getIsAllPageRowsSelected() ||
//             (table.getIsSomePageRowsSelected() && "indeterminate")
//           }
//           onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
//           aria-label="Select all"
//         />
//       ),
//       cell: ({ row }) => (
//         <Checkbox
//           checked={row.getIsSelected()}
//           onCheckedChange={(value) => row.toggleSelected(!!value)}
//           aria-label="Select row"
//         />
//       ),
//       enableSorting: false,
//     },
//     // {
//     //   accessorKey: "id",
//     //   header: "ID",
//     //   cell: ({ row }) => (
//     //     <div
//     //       className="font-medium text-xs text-muted-foreground truncate max-w-[50px]"
//     //       title={row.original.id}
//     //     >
//     //       {row.original.id}
//     //     </div>
//     //   ),
//     // },
//     {
//       accessorKey: "name",
//       header: "College Name",
//       cell: ({ row }) => (
//         <div
//           className="font-medium cursor-pointer truncate"
//           onClick={() =>
//             window.open(`/admin/universities/${row.original.id}`, "_blank")
//           }
//           title={row.original.name}
//         >
//           {row.original.name}
//         </div>
//       ),
//     },
//     {
//       accessorKey: "state",
//       header: "State",
//       cell: ({ row }) => (
//         <div className="text-muted-foreground">{row.original.state}</div>
//       ),
//     },

//     {
//       accessorKey: "status",
//       header: "Status",
//       cell: ({ row }) => {
//         const status = row.original.status;
//         const createdAt = row.original.created_at;
//         const updatedAt = row.original.updated_at;

//         const displayStatus =
//           status?.toUpperCase() === "DRAFT" && createdAt && updatedAt
//             ? "In Progress"
//             : status.charAt(0).toUpperCase() + status.slice(1);
//         let statusClass = "";

//         // Apply different styling based on status
//         switch (status) {
//           case "draft":
//             statusClass = "bg-gray-100 text-gray-800";
//             break;
//           case "pending_approval":
//             statusClass = "bg-yellow-100 text-yellow-800";
//             break;
//           case "published":
//             statusClass = "bg-green-100 text-green-800";
//             break;
//           case "rejected":
//             statusClass = "bg-red-100 text-red-800";
//             break;
//           default:
//             statusClass = "bg-gray-100 text-gray-800";
//         }

//         return (
//           <div
//             className={`px-2 py-1 rounded-sm text-xs font-medium inline-block ${statusClass}`}
//           >
//             {displayStatus.split("_").join(" ")}
//           </div>
//         );
//       },
//     },
//     // {
//     //   header: "Email",
//     //   accessorFn: (row) => row.contact.email,
//     //   cell: ({ row }) => (
//     //     <div
//     //       className="text-muted-foreground truncate max-w-[120px]"
//     //       title={row.original.contact.email}
//     //     >
//     //       {row.original.contact.email}
//     //     </div>
//     //   ),
//     // },
//     {
//       accessorKey: "updated_at",
//       header: "Updated At",
//       cell: ({ row }) => (
//         <div
//           className="text-muted-foreground text-xs"
//           title={row.original.updated_at || ""}
//         >
//           {row.original.updated_at
//             ? new Date(row.original.updated_at).toLocaleDateString("en-GB", {
//                 day: "2-digit",
//                 month: "2-digit",
//                 year: "2-digit",
//               })
//             : "N/A"}
//         </div>
//       ),
//     },
//     {
//       accessorKey: "assigned_to",
//       header: "Assigned To",
//       cell: ({ row }) => (
//         <div
//           className="text-muted-foreground truncate"
//           title={row.original.assigned_to || ""}
//         >
//           {row.original.assigned_to || "Unassigned"}
//         </div>
//       ),
//     },
//     // {
//     //   accessorKey: "actions",
//     //   header: "Actions",
//     //   cell: ({ row }) => {
//     //     const university = row.original
//     //     const isApproved = university.status === "published"
//     //     const isPendingApproval = university.status === "pending_approval"
//     //     return (
//     //       <div className="flex items-center justify-center">
//     //         <DropdownMenu>
//     //           <DropdownMenuTrigger asChild>
//     //             <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
//     //               <span className="sr-only">Open menu</span>
//     //               <MoreHorizontal className="h-4 w-4" />
//     //             </Button>
//     //           </DropdownMenuTrigger>
//     //           <DropdownMenuContent align="end">
//     //             {isApproved ? (
//     //               <DropdownMenuItem onClick={() => handleView(university.id)}>
//     //                 <span>View</span>
//     //               </DropdownMenuItem>
//     //             ) : (
//     //               <DropdownMenuItem onClick={() => handleEdit(university.id)}>

//     //                 <span>Edit</span>
//     //               </DropdownMenuItem>
//     //             )}

//     //             { isPendingApproval && (
//     //               <>
//     //                 <DropdownMenuSeparator />
//     //                 <DropdownMenuItem onClick={() => handleApprove(university.id)} >

//     //                   <span>Approve</span>
//     //                 </DropdownMenuItem>
//     //                 <DropdownMenuItem onClick={() => handleReject(university.id)} >

//     //                   <span>Reject</span>
//     //                 </DropdownMenuItem>
//     //               </>
//     //             )}

//     //             <DropdownMenuSeparator />
//     //             <DropdownMenuItem onClick={() => openDeleteDialog(university.id)} className="text-red-600">
//     //               <span>Delete</span>
//     //             </DropdownMenuItem>
//     //           </DropdownMenuContent>
//     //         </DropdownMenu>
//     //       </div>
//     //     );
//     //   },
//     // },
//   ];

//   // Loading state for initial load
//   if (isLoading && pagination.pageIndex === 0 && !debouncedSearchQuery) {
//     return (
//       <div className="flex justify-center items-center h-64">
//         <Loader2 className="h-8 w-8 animate-spin text-primary" />
//         <span className="ml-2">Loading colleges...</span>
//       </div>
//     );
//   }

//   if (error) {
//     return (
//       <div className="flex flex-col justify-center items-center h-64 text-red-500">
//         <p className="mb-4">Error: {error}</p>
//         <Button
//           variant="outline"
//           onClick={() =>
//             fetchUniversities(
//               pagination.pageIndex,
//               pagination.pageSize,
//               debouncedSearchQuery
//             )
//           }
//         >
//           Retry
//         </Button>
//       </div>
//     );
//   }
//   // Count selected rows
//   const selectedCount = Object.keys(rowSelection).length;

//   return (
//     <Card className="shadow-xs">
//       <CardHeader className="pb-3">
//         <div className="flex justify-end items-center">
//           {selectedCount > 0 && (
//             <Button
//               onClick={() => setIsAssignDialogOpen(true)}
//               className="flex items-center gap-2"
//             >
//               <Users className="h-4 w-4" />
//               Assign {selectedCount}{" "}
//               {selectedCount === 1 ? "College" : "Colleges"}
//             </Button>
//           )}
//         </div>
//       </CardHeader>
//       <CardContent>
//         <div className="space-y-4">
//           <AdminUniversityTable
//             columns={columns}
//             data={universities}
//             onSearch={handleSearch}
//             searchValue={searchQuery}
//             totalCount={pagination.totalCount}
//             // Pass status filter props to the table component
//             statusOptions={statusOptions}
//             programsOptions={programsOptions}
//             athleticsOptions={athleticsOptions}
//             stateOptions={stateOptions}
//             groupOptions={groupOptions}
//             assigneeOptions={assigneeOptions}
//             handleStateFilterChange={handleStateFilterChange}
//             clearStateFilters={clearStateFilters}
//             handleGroupFilterChange={handleGroupFilterChange}
//             clearGroupFilters={clearGroupFilters}
//             handleAssigneeFilterChange={handleAssigneeFilterChange}
//             clearAssigneeFilters={clearAssigneeFilters}
//             stateFilterOpen={stateFilterOpen}
//             setStateFilterOpen={setStateFilterOpen}
//             groupFilterOpen={groupFilterOpen}
//             setGroupFilterOpen={setGroupFilterOpen}
//             assigneeFilterOpen={assigneeFilterOpen}
//             setAssigneeFilterOpen={setAssigneeFilterOpen}
//             statusFilterOpen={statusFilterOpen}
//             programsFilterOpen={programsFilterOpen}
//             athleticsFilterOpen={athleticsFilterOpen}
//             setStatusFilterOpen={setStatusFilterOpen}
//             setProgramsFilterOpen={setProgramsFilterOpen}
//             setAthleticsFilterOpen={setAthleticsFilterOpen}
//             statusFilterSearch={statusFilterSearch}
//             setStatusFilterSearch={setStatusFilterSearch}
//             handleStatusFilterChange={handleStatusFilterChange}
//             handleProgramsFilterChange={handleProgramsFilterChange}
//             handleAthleticsFilterChange={handleAthleticsFilterChange}
//             clearStatusFilters={clearStatusFilters}
//             clearProgramsFilters={clearProgramsFilters}
//             clearAthleticsFilters={clearAthleticsFilters}
//             clearAllFilters={clearAllFilters}
//             getFilteredStatusOptions={getFilteredStatusOptions}
//             activeFiltersCount={activeFiltersCount}
//             // Pass row selection props
//             rowSelection={rowSelection}
//             setRowSelection={setRowSelection}
//           />

//           {/* Server-side pagination controls */}
//           <div className="flex items-center justify-between mt-4">
//             <div className="text-sm text-muted-foreground">
//               Showing {pagination.pageIndex * pagination.pageSize + 1} to{" "}
//               {Math.min(
//                 (pagination.pageIndex + 1) * pagination.pageSize,
//                 pagination.totalCount
//               )}{" "}
//               of {pagination.totalCount} entries
//             </div>
//             <div className="flex items-center space-x-2">
//               <Button
//                 variant="outline"
//                 size="sm"
//                 onClick={() => handlePageChange(pagination.pageIndex - 1)}
//                 disabled={pagination.pageIndex === 0 || isLoading}
//                 className="h-8 px-4"
//               >
//                 Previous
//               </Button>
//               <div className="flex items-center justify-center text-sm">
//                 Page {pagination.pageIndex + 1} of {pagination.totalPages || 1}
//               </div>
//               <Button
//                 variant="outline"
//                 size="sm"
//                 onClick={() => handlePageChange(pagination.pageIndex + 1)}
//                 disabled={
//                   pagination.pageIndex >= pagination.totalPages - 1 || isLoading
//                 }
//                 className="h-8 px-4"
//               >
//                 {isLoading ? (
//                   <span className="flex items-center">
//                     <Loader2 className="h-3 w-3 animate-spin mr-2" />
//                     Loading...
//                   </span>
//                 ) : (
//                   "Next"
//                 )}
//               </Button>
//             </div>
//           </div>
//         </div>
//       </CardContent>

//       {isDeleteDialogOpen && selectedUniversityId && (
//         <ConfirmationDialog
//           isOpen={isDeleteDialogOpen}
//           onClose={() => setIsDeleteDialogOpen(false)}
//           onConfirm={() => {
//             // Handle delete logic here
//             setIsDeleteDialogOpen(false);
//           }}
//           title="Delete College"
//           description="Are you sure you want to delete this college? This action cannot be undone."
//         />
//       )}

//       {/* Assign User Dialog */}
//       {isAssignDialogOpen && (
//         <AssignUserDialog
//           isOpen={isAssignDialogOpen}
//           onClose={() => setIsAssignDialogOpen(false)}
//           selectedUniversities={getSelectedUniversityIds()}
//           onAssignSuccess={handleAssignSuccess}
//         />
//       )}
//     </Card>
//   );
// }
