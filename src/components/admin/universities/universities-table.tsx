"use client";

import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
  type SortingState,
  getSortedRowModel,
  type ColumnFiltersState,
  getFilteredRowModel,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";

interface AdminUniversityTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onSearch?: (value: string) => void;
  searchValue?: string;
}

export default function AdminUniversityTable<TData, TValue>({
  columns,
  data,
  onSearch,
  searchValue,
}: AdminUniversityTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
      columnFilters,
    },
    // Remove pagination from the table since we're handling it at the server level
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 w-full max-w-sm">
          <div className="relative w-full">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search universities..."
              value={searchValue || ""}
              onChange={(event) => onSearch?.(event.target.value)}
              className="w-full pl-9 pr-4"
            />
          </div>
        </div>
        <div className="text-sm text-muted-foreground">
          {data.length} universities found
        </div>
      </div>

      <div className="rounded-md border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/50">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-muted/50">
                  {headerGroup.headers.map((header) => {
                    return (
                      <TableHead
                        key={header.id}
                        className="py-3 px-4 text-left font-medium text-muted-foreground"
                        style={{
                          width: getColumnWidth(header.id),
                          maxWidth: getColumnWidth(header.id),
                        }}
                      >
                        {header.isPlaceholder ? null : (
                          <div
                            className={
                              header.column.getCanSort()
                                ? "flex items-center gap-1 cursor-pointer select-none"
                                : undefined
                            }
                            onClick={header.column.getToggleSortingHandler()}
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            {header.column.getCanSort() && (
                              <div className="flex flex-col">
                                <ChevronUp
                                  className={`h-3 w-3 ${
                                    header.column.getIsSorted() === "asc"
                                      ? "text-primary"
                                      : "text-muted-foreground/30"
                                  }`}
                                />
                                <ChevronDown
                                  className={`h-3 w-3 -mt-1 ${
                                    header.column.getIsSorted() === "desc"
                                      ? "text-primary"
                                      : "text-muted-foreground/30"
                                  }`}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row, index) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && "selected"}
                    className={`hover:bg-muted/50 ${
                      index % 2 === 0 ? "bg-white" : "bg-muted/20"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className="py-3 px-4"
                        style={{
                          width: getColumnWidth(cell.column.id),
                          maxWidth: getColumnWidth(cell.column.id),
                        }}
                      >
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
                    No results found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Removed pagination controls from here since we're handling it at the parent level */}
    </div>
  );
}

// Helper function to determine column widths
function getColumnWidth(columnId: string): string {
  switch (columnId) {
    case "id":
      return "15%";
    case "name":
      return "35%";
    case "contact.phone":
    case "Phone No":
      return "20%";
    case "contact.email":
    case "Email":
      return "20%";
    case "actions":
      return "10%";
    default:
      return "auto";
  }
}
