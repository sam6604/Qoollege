"use client"

import { fetchWithAuth } from "@/lib/api"
import { ColumnDef } from "@tanstack/react-table"
import { useSession } from "next-auth/react"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { Loader2 } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import AccessManagementTable from "@/components/admin/access-management/access-management-table"
import { AssignUserRolePopover } from "@/components/admin/access-management/assign-role-popover"
import { Badge } from "@/components/ui/badge"
import { User, PaginationState } from "@/types/access-management"
import { useDebounce } from "@/hooks/use-debounce"

export default function AccessManagementLayout() {

    const [isLoading, setIsLoading] = useState(true)
    const { data: session } = useSession();
    const [users, setUsers] = useState<User[]>([])
    const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})
    const [error, setError] = useState<string | null>(null)
    const [searchQuery, setSearchQuery] = useState("");
    const debouncedSearchQuery = useDebounce(searchQuery, 500);

    // Pagination state
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: 10,
        totalCount: 0,
        totalPages: 0,
    });

    const handleSearch = (value: string) => {
        setSearchQuery(value.toLowerCase());
    };

    // Define the columns for your university table
    const columns: ColumnDef<User, any>[] = [
        {
            accessorKey: "name",
            header: "User Name",
            cell: ({ row }) => {
                const { first_name, last_name } = row.original;

                const fullName = `${first_name ?? "Unnamed"} ${last_name ?? "User"}`.trim();

                return (
                    <div className="font-medium cursor-pointer truncate max-w-[200px]">
                        {fullName || "Unnamed User"}
                    </div>
                );
            }
        },
        {
            header: "Email",
            accessorFn: (row) => row.email,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={row.original.email}
                >
                    {row.original.email}
                </div>
            ),
        },
        {
            header: "Is Active",
            accessorFn: (row) => row.is_active,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={"Is Active"}
                >
                    {row.original.is_active === true ? "Yes" : "No"}
                </div>
            ),
        },
        {
            id: "roles",
            header: "Roles",
            cell: ({ row }) => {
                const { is_superuser, roles } = row.original
                return (
                    <div className="text-muted-foreground flex flex-wrap items-center">
                        {[...new Set(roles || [])].map((role, index) => (
                            <div key={`role-${index}`} className="mr-1 mb-1">
                                <Badge>{role}</Badge>
                            </div>
                        ))}
                        {is_superuser && (
                            <div className="mr-1 mb-1">
                                <Badge>SUPER USER</Badge>
                            </div>
                        )}
                    </div>
                )
            },
        },
        {
            header: "Auth Type",
            accessorFn: (row) => row.google_id,
            cell: ({ row }) => (
                <div
                    className="text-muted-foreground truncate max-w-[120px]"
                    title={"Google User"}
                >
                    {row.original.google_id === null || row.original.google_id === "" ? "Credentials" : "Google"}
                </div>
            ),
        },
        {
            header: "Actions",
            // accessorFn: (row) => row.,
            cell: ({ row }) => {
                const { first_name, last_name } = row.original
                const fullName = `${first_name ?? ""} ${last_name ?? ""}`.trim();
                const assignedRoles: string[] = [
                    ...(Array.isArray(row.original.roles) ? row.original.roles : []),
                    ...(row.original.is_superuser ? ["SUPERUSER"] : [])
                ];
                return (
                    <div className="text-muted-foreground truncate" >
                        <AssignUserRolePopover userName={fullName} userId={row.original.id as string} roles={assignedRoles} />
                    </div >

                )
            }

        },
    ];

    useEffect(() => {
        const fetchUsers = async (
            pageIndex: number,
            pageSize: number,
            search?: string
        ) => {
            setIsLoading(true)
            setError(null);
            try {
                const skip = pageIndex * pageSize;

                let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=all&skip=${skip}&limit=${pageSize}`;

                // Add search parameter if it exists
                if (search && search.trim()) {
                    url += `&first_name=${encodeURIComponent(search.trim())}`;
                }
                console.log("Fetching users from URL:", url); // Debugging line

                const response = await fetchWithAuth(url)

                if (!response.ok) {
                    throw new Error("Failed to fetch users")
                }

                const result = await response.json()

                setUsers(result.data)
                setPagination((prev) => ({
                    ...prev,
                    totalCount: result.total_count,
                    totalPages: result.total_pages,
                }));
                setRowSelection({});
            } catch (error) {
                console.error("Error fetching users:", error)
                toast.error("Failed to load users. Please try again.")
            } finally {
                setIsLoading(false)
            }
        }
        if (session?.user?.sub) {
            fetchUsers(pagination.pageIndex, pagination.pageSize, debouncedSearchQuery)
        }
    }, [session?.user?.sub, pagination.pageIndex, pagination.pageSize, debouncedSearchQuery])

    useEffect(() => {
        // Reset to first page when search or status filter changes
        setPagination((prev) => {
          if (prev.pageIndex === 0) return prev; // 🔐 Prevent unnecessary update
          return {
            ...prev,
            pageIndex: 0,
          };
        });
      }, [
        debouncedSearchQuery,
      ]);

    const handlePageChange = (newPage: number) => {
        setPagination((prev) => ({
            ...prev,
            pageIndex: newPage,
        }));
    };

    // Loading state for initial load
    if (isLoading && pagination.pageIndex === 0 && !debouncedSearchQuery) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-2">Loading Users Table...</span>
            </div>
        );
    }

    return (
        <Card className="shadow-sm">
            <CardContent className="mt-9">
                <div className="space-y-4">
                    <AccessManagementTable
                        columns={columns}
                        onSearch={handleSearch}
                        searchValue={searchQuery}
                        data={users}
                        totalCount={pagination.totalCount}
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
        </Card >
    )
}