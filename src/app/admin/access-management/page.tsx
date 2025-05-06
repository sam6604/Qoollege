"use client"

import { fetchWithAuth } from "@/lib/api"
import { ColumnDef } from "@tanstack/react-table"
import { useSession } from "next-auth/react"
import { useEffect, useState } from "react"
import toast from "react-hot-toast"
import { Checkbox } from "@/components/ui/checkbox"
import { Loader2, Users } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import AccessManagementTable from "@/components/admin/access-management/access-management-table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AssignUserRolePopover } from "@/components/admin/access-management/assign-role-popover"
import { Badge } from "@/components/ui/badge"
import { pages } from "next/dist/build/templates/app-page"

export interface User {
    about: string | null;
    date_of_birth: string | null;
    email: string;
    first_name: string | null;
    gender: string | null;
    google_id: string | null;
    id: string;
    is_active: boolean;
    is_superuser: boolean;
    last_name: string | null;
    parent_email: string | null;
    phone_number: string | null;
    roles: string[]; // assuming roles are strings like ['STAFF']
    state: string;
    stripe_customer_id: string | null;
    stripe_subscription_status: string | null;
}


// Pagination state interface
interface PaginationState {
    pageIndex: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
}

export default function AccessManagementLayout() {

    const [isLoading, setIsLoading] = useState(false)
    const { data: session } = useSession();
    const [users, setUsers] = useState<User[]>([])
    const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})
    const [error, setError] = useState<string | null>(null)

    // Pagination state
    const [pagination, setPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: 10,
        totalCount: 0,
        totalPages: 0,
    });



    // Define the columns for your university table
    const columns: ColumnDef<User, any>[] = [
        {
            accessorKey: "name",
            header: "User Name",
            cell: ({ row }) => {
                const { first_name, last_name } = row.original;

                const hasFirstName = first_name && first_name.trim() !== "";
                const hasLastName = last_name && last_name.trim() !== "";

                const fullName = `${hasFirstName ? first_name : ""} ${hasLastName ? last_name : ""}`.trim();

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
                                <Badge>Super User</Badge>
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
        ) => {
            setIsLoading(true)
            setError(null);
            try {
                const skip = pageIndex * pageSize;
                const response = await fetchWithAuth(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/grid?role=all&skip=${skip}&limit=${pageSize}`,
                    {
                        method: "GET",
                    },
                )

                if (!response.ok) {
                    throw new Error("Failed to fetch users")
                }

                const result = await response.json()
                console.log(result, "user grid access management api call")
                
                setUsers(result.data)
                setPagination((prev) => ({
                    ...prev,
                    totalCount: result.total_count,
                    totalPages: result.total_pages,
                  }));
                  console.log(result.data)

            } catch (error) {
                console.error("Error fetching users:", error)
                toast.error("Failed to load users. Please try again.")
            } finally {
                setIsLoading(false)
            }
        }
        fetchUsers(pagination.pageIndex, pagination.pageSize)
        if (session?.user?.sub) {
        }
    }, [session?.user?.sub, pagination.pageIndex, pagination.pageSize])

    const handlePageChange = (newPage: number) => {
        setPagination((prev) => ({
            ...prev,
            pageIndex: newPage,
        }));
    };

    // Loading state for initial load
    if (isLoading && pagination.pageIndex === 0) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <span className="ml-2">Loading Users Table...</span>
            </div>
        );
    }

    return (
        <Card className="shadow-sm">
            <CardHeader className="pb-3">
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle>Users Table</CardTitle>
                        <CardDescription>Manage all users in the system.</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <AccessManagementTable
                        columns={columns}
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