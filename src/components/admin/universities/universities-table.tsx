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
import { ChevronDown, ChevronUp, Search, Filter, Check, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"

// Status option interface
interface StatusOption {
  value: string
  label: string
  count: number
  checked: boolean
}

interface AdminUniversityTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  onSearch?: (value: string) => void;
  searchValue?: string;
  totalCount?: number;
  // New props for status filter
  statusOptions: StatusOption[]
  statusFilterOpen: boolean
  setStatusFilterOpen: (open: boolean) => void
  statusFilterSearch: string
  setStatusFilterSearch: (search: string) => void
  handleStatusFilterChange: (value: string, checked: boolean) => void
  clearStatusFilters: () => void
  getFilteredStatusOptions: () => StatusOption[]
  activeFiltersCount: number
}



export default function AdminUniversityTable<TData, TValue>({
  columns,
  data,
  onSearch,
  searchValue,
  totalCount = 0,
  // New props for status filter
  statusOptions,
  statusFilterOpen,
  setStatusFilterOpen,
  statusFilterSearch,
  setStatusFilterSearch,
  handleStatusFilterChange,
  clearStatusFilters,
  getFilteredStatusOptions,
  activeFiltersCount,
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
          {/* Status filter popover - moved from page.tsx */}
          <div className="flex items-center gap-2">
            <Popover open={statusFilterOpen} onOpenChange={setStatusFilterOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 gap-1">
                  <Filter className="h-3.5 w-3.5" />
                  Status
                  {activeFiltersCount > 0 && (
                    <span className="ml-1 rounded-full bg-primary w-5 h-5 text-[10px] flex items-center justify-center text-primary-foreground">
                      {activeFiltersCount}
                    </span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0" align="start">
                <div className="p-2">
                  <Input
                    placeholder="Status"
                    value={statusFilterSearch}
                    onChange={(e) => setStatusFilterSearch(e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="max-h-[200px] overflow-auto">
                  {getFilteredStatusOptions().map((option) => (
                    <div
                      key={option.value}
                      className="flex items-center justify-between px-3 py-2 hover:bg-muted cursor-pointer"
                      onClick={() => handleStatusFilterChange(option.value, !option.checked)}
                    >
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={option.checked}
                          onCheckedChange={(checked) => handleStatusFilterChange(option.value, checked as boolean)}
                          id={`status-${option.value}`}
                        />
                        <div className="flex items-center gap-1.5">
                          {option.value === "draft" && (
                            <div className="w-4 h-4 rounded-full bg-gray-100 flex items-center justify-center">
                              <Check className="h-2.5 w-2.5 text-gray-600" />
                            </div>
                          )}
                          {option.value === "approval pending" && (
                            <div className="w-4 h-4 rounded-full bg-yellow-100 flex items-center justify-center">
                              <Check className="h-2.5 w-2.5 text-yellow-600" />
                            </div>
                          )}
                          {option.value === "approved" && (
                            <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center">
                              <Check className="h-2.5 w-2.5 text-green-600" />
                            </div>
                          )}
                          {option.value === "rejected" && (
                            <div className="w-4 h-4 rounded-full bg-red-100 flex items-center justify-center">
                              <X className="h-2.5 w-2.5 text-red-600" />
                            </div>
                          )}
                          <label htmlFor={`status-${option.value}`} className="text-sm cursor-pointer">
                            {option.label}
                          </label>
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">{option.count}</span>
                    </div>
                  ))}
                </div>
                {activeFiltersCount > 0 && (
                  <div className="p-2 border-t">
                    <Button variant="ghost" size="sm" className="w-full text-xs h-8" onClick={clearStatusFilters}>
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="text-sm text-muted-foreground">
          {totalCount} universities found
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
                                  className={`h-3 w-3 ${header.column.getIsSorted() === "asc"
                                      ? "text-primary"
                                      : "text-muted-foreground/30"
                                    }`}
                                />
                                <ChevronDown
                                  className={`h-3 w-3 -mt-1 ${header.column.getIsSorted() === "desc"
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
                    className={`hover:bg-muted/50 ${index % 2 === 0 ? "bg-white" : "bg-muted/20"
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
