import React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
}

export interface ServerPaginatedTableProps<T> {
  data: T[];
  pagination: PaginationInfo;
  isLoading?: boolean;
  title?: string;
  description?: string;
  children: React.ReactNode; // Table rows
  headers: string[];
  emptyMessage?: string;
}

export function ServerPaginatedTable<T>({
  data,
  pagination,
  isLoading = false,
  title,
  description,
  children,
  headers,
  emptyMessage = "No data found.",
}: ServerPaginatedTableProps<T>) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", newPage.toString());
    router.push(`?${params.toString()}`);
  };

  const PaginationControls = () => {
    if (pagination.totalPages <= 1) return null;

    return (
      <div className="flex items-center justify-between space-x-2 py-4">
        <div className="text-sm text-muted-foreground">
          Showing {(pagination.currentPage - 1) * pagination.pageSize + 1} to{" "}
          {Math.min(
            pagination.currentPage * pagination.pageSize,
            pagination.totalCount
          )}{" "}
          of {pagination.totalCount} entries
        </div>
        <div className="space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.currentPage - 1)}
            disabled={pagination.currentPage <= 1 || isLoading}
          >
            Previous
          </Button>
          <div className="inline-flex items-center text-sm">
            Page {pagination.currentPage} of {pagination.totalPages}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.currentPage + 1)}
            disabled={
              pagination.currentPage >= pagination.totalPages || isLoading
            }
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
    );
  };

  return (
    <Card>
      {(title || description) && (
        <CardHeader>
          {title && <CardTitle>{title}</CardTitle>}
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
      )}
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {headers.map((header, index) => (
                  <TableHead key={index}>{header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.length > 0 ? (
                children
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={headers.length}
                    className="h-24 text-center"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <PaginationControls />
      </CardContent>
    </Card>
  );
}
