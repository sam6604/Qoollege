"use client";

import { useState, useEffect } from "react";
import AdminUniversityTable from "@/components/admin/universities/universities-table";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Edit, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmationDialog } from "@/components/admin/universities/confirmation-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useDebounce } from "@/hooks/use-debounce";

// Define the University type based on the API response
interface University {
  id: string;
  unid: string;
  name: string;
  contact_phone: string;
  contact_email: string;
  created_at: string;
  updated_at: string | null;
}

// Define the transformed University type that matches your table structure
interface TransformedUniversity {
  id: string;
  unid: string;
  name: string;
  contact: {
    phone: string;
    email: string;
  };
  created_at: string;
  updated_at: string | null;
}

// Pagination state interface
interface PaginationState {
  pageIndex: number;
  pageSize: number;
  totalCount: number;
}

export default function University() {
  const router = useRouter();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedUniversityId, setSelectedUniversityId] = useState<
    string | null
  >(null);
  const [universities, setUniversities] = useState<TransformedUniversity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebounce(searchQuery, 500); // 500ms debounce

  // Pagination state
  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
    totalCount: 0,
  });

  // Function to fetch universities with pagination and search
  const fetchUniversities = async (
    pageIndex: number,
    pageSize: number,
    search?: string
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const skip = pageIndex * pageSize;
      let url = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/university/grid?skip=${skip}&limit=${pageSize}`;

      // Add search parameter if it exists
      if (search && search.trim()) {
        console.log("Searching for:", search);
        url += `&university_name=${encodeURIComponent(search.trim())}`;
      }

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Error fetching universities: ${response.status}`);
      }

      // Get total count from headers if available, or estimate from data
      const totalCountHeader = response.headers.get("x-total-count");
      let totalCount = pagination.totalCount;

      // Parse the response data
      const data: University[] = await response.json();

      console.log("Response:", data);

      // If we don't have a total count header, estimate based on data
      if (!totalCountHeader) {
        // If we received fewer items than requested, we're likely at the end
        if (data.length < pageSize) {
          totalCount = skip + data.length;
        }
        // If we're not on the first page and received a full page, estimate conservatively
        else if (pageIndex > 0) {
          totalCount = Math.max(totalCount, skip + pageSize + 1); // At least one more page
        }
        // If we're on the first page, set a minimum count
        else {
          totalCount = Math.max(100, data.length); // Assume at least 100 total items
        }
      } else {
        totalCount = Number.parseInt(totalCountHeader, 10);
      }

      // Transform the data to match your table structure
      const transformedData: TransformedUniversity[] = data.map(
        (university) => ({
          id: university.id,
          unid: university.unid,
          name: university.name,
          contact: {
            phone: university.contact_phone,
            email: university.contact_email,
          },
          created_at: university.created_at,
          updated_at: university.updated_at,
        })
      );

      setUniversities(transformedData);
      setPagination((prev) => ({
        ...prev,
        totalCount,
      }));
    } catch (err) {
      console.error("Failed to fetch universities:", err);
      setError(
        err instanceof Error ? err.message : "An unknown error occurred"
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Effect for search changes
  useEffect(() => {
    // Reset to first page when search changes
    if (debouncedSearchQuery !== searchQuery) {
      setPagination((prev) => ({
        ...prev,
        pageIndex: 0,
      }));
    }

    fetchUniversities(
      pagination.pageIndex,
      pagination.pageSize,
      debouncedSearchQuery
    );
  }, [pagination.pageIndex, pagination.pageSize, debouncedSearchQuery]);

  const handlePageChange = (newPage: number) => {
    setPagination((prev) => ({
      ...prev,
      pageIndex: newPage,
    }));
  };

  const handleSearch = (value: string) => {
    setSearchQuery(value);
  };

  const handleEdit = (id: string) => {
    console.log(`Editing university with ID: ${id}`);
    router.push(`/admin/universities/${id}`);
  };

  const openDeleteDialog = (id: string) => {
    setSelectedUniversityId(id);
    setIsDeleteDialogOpen(true);
  };

  // Define the columns for your university table
  const columns: ColumnDef<TransformedUniversity, any>[] = [
    {
      accessorKey: "id",
      header: "ID",
      cell: ({ row }) => (
        <div
          className="font-medium text-xs text-muted-foreground truncate max-w-[150px]"
          title={row.original.id}
        >
          {row.original.id}
        </div>
      ),
    },
    {
      accessorKey: "name",
      header: "University Name",
      cell: ({ row }) => <div className="font-medium">{row.original.name}</div>,
    },
    {
      header: "Phone No",
      accessorFn: (row) => row.contact.phone,
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {row.original.contact.phone}
        </div>
      ),
    },
    {
      header: "Email",
      accessorFn: (row) => row.contact.email,
      cell: ({ row }) => (
        <div
          className="text-muted-foreground truncate max-w-[200px]"
          title={row.original.contact.email}
        >
          {row.original.contact.email}
        </div>
      ),
    },
    {
      accessorKey: "actions",
      header: "Actions",
      cell: ({ row }) => {
        return (
          <div className="flex items-center justify-center">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleEdit(row.original.unid)}
              className="h-8 w-8 p-0 rounded-full"
            >
              <span className="sr-only">Edit</span>
              <Edit className="h-4 w-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  // Loading state for initial load
  if (isLoading && pagination.pageIndex === 0 && !debouncedSearchQuery) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Loading universities...</span>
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
              debouncedSearchQuery
            )
          }
        >
          Retry
        </Button>
      </div>
    );
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle>Universities</CardTitle>
        <CardDescription>
          Manage all universities in the system.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <AdminUniversityTable
            columns={columns}
            data={universities}
            onSearch={handleSearch}
            searchValue={searchQuery}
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
                Page {pagination.pageIndex + 1} of{" "}
                {Math.ceil(pagination.totalCount / pagination.pageSize) || 1}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePageChange(pagination.pageIndex + 1)}
                disabled={
                  pagination.pageIndex >=
                    Math.ceil(pagination.totalCount / pagination.pageSize) -
                      1 || isLoading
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
            // Handle delete logic here
            console.log(`Deleting university with ID: ${selectedUniversityId}`);
            setIsDeleteDialogOpen(false);
          }}
          title="Delete University"
          description="Are you sure you want to delete this university? This action cannot be undone."
        />
      )}
    </Card>
  );
}
