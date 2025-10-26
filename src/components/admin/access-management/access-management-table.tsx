// "use client"

// import { Input } from "@/components/ui/input";
// import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
// import { ColumnDef, ColumnFiltersState, flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, SortingState, useReactTable } from "@tanstack/react-table";
// import { ChevronUp, ChevronDown, Search } from "lucide-react";
// import { useState } from "react";

// export interface UsersTableProps<TData> {
//     columns: ColumnDef<TData, any>[];
//     data: TData[];
//     onSearch?: (value: string) => void;
//     searchValue?: string;
//     totalCount: number;
//     rowSelection: Record<string, boolean>;
//     setRowSelection: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
// }

// export default function AccessManagementTable<TData>({
//     columns,
//     data,
//     onSearch,
//     searchValue,
//     totalCount,
//     rowSelection,
//     setRowSelection
// }: UsersTableProps<TData>) {
//     const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
//     const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

//     const table = useReactTable({
//         data,
//         columns,
//         getCoreRowModel: getCoreRowModel(),
//         onSortingChange: setSorting,
//         getSortedRowModel: getSortedRowModel(),
//         onColumnFiltersChange: setColumnFilters,
//         getFilteredRowModel: getFilteredRowModel(),
//         state: {
//             sorting,
//             columnFilters,
//             rowSelection,
//         },
//         enableRowSelection: true,
//         onRowSelectionChange: setRowSelection,
//         // Remove pagination from the table since we're handling it at the server level
//     });

//     return (
//         <div className="space-y-4">
//                 <div className="relative w-96">
//                     <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
//                     <Input
//                         placeholder="Search users..."
//                         value={searchValue || ""}
//                         onChange={(event) => onSearch?.(event.target.value)}
//                         className="w-full pl-9 pr-4"
//                     />
//                 </div>
//             <div className="rounded-md border overflow-hidden">
//                 <div className="overflow-x-auto">
//                     <Table>
//                         <TableHeader className="bg-muted/50">
//                             {table.getHeaderGroups().map((headerGroup) => (
//                                 <TableRow key={headerGroup.id} className="hover:bg-muted/50">
//                                     {headerGroup.headers.map((header) => {
//                                         return (
//                                             <TableHead
//                                                 key={header.id}
//                                                 className="py-3 px-4 text-left font-medium text-muted-foreground"
//                                                 style={{
//                                                     width: getColumnWidth(header.id),
//                                                     maxWidth: getColumnWidth(header.id),
//                                                 }}
//                                             >
//                                                 {header.isPlaceholder ? null : (
//                                                     <div
//                                                         className={
//                                                             header.column.getCanSort()
//                                                                 ? "flex items-center gap-1 cursor-pointer select-none"
//                                                                 : undefined
//                                                         }
//                                                         onClick={header.column.getToggleSortingHandler()}
//                                                     >
//                                                         {flexRender(
//                                                             header.column.columnDef.header,
//                                                             header.getContext()
//                                                         )}
//                                                         {header.column.getCanSort() && (
//                                                             <div className="flex flex-col">
//                                                                 <ChevronUp
//                                                                     className={`h-3 w-3 ${header.column.getIsSorted() === "asc"
//                                                                         ? "text-primary"
//                                                                         : "text-muted-foreground/30"
//                                                                         }`}
//                                                                 />
//                                                                 <ChevronDown
//                                                                     className={`h-3 w-3 -mt-1 ${header.column.getIsSorted() === "desc"
//                                                                         ? "text-primary"
//                                                                         : "text-muted-foreground/30"
//                                                                         }`}
//                                                                 />
//                                                             </div>
//                                                         )}
//                                                     </div>
//                                                 )}
//                                             </TableHead>
//                                         );
//                                     })}
//                                 </TableRow>
//                             ))}
//                         </TableHeader>
//                         <TableBody>
//                             {table.getRowModel().rows?.length ? (
//                                 table.getRowModel().rows.map((row, index) => (
//                                     <TableRow
//                                         key={row.id}
//                                         data-state={row.getIsSelected() && "selected"}
//                                         className={`hover:bg-muted/50 ${index % 2 === 0 ? "bg-white" : "bg-muted/20"
//                                             }`}
//                                     >
//                                         {row.getVisibleCells().map((cell) => (
//                                             <TableCell
//                                                 key={cell.id}
//                                                 className="py-3 px-4"
//                                                 style={{
//                                                     width: getColumnWidth(cell.column.id),
//                                                     maxWidth: getColumnWidth(cell.column.id),
//                                                 }}
//                                             >
//                                                 {flexRender(
//                                                     cell.column.columnDef.cell,
//                                                     cell.getContext()
//                                                 )}
//                                             </TableCell>
//                                         ))}
//                                     </TableRow>
//                                 ))
//                             ) : (
//                                 <TableRow>
//                                     <TableCell
//                                         colSpan={columns?.length ?? 1}
//                                         className="h-24 text-center"
//                                     >
//                                         No results found.
//                                     </TableCell>
//                                 </TableRow>
//                             )}
//                         </TableBody>
//                     </Table>
//                 </div>
//             </div>
//         </div>
//     )
// }

// function getColumnWidth(columnId: string): string {
//     switch (columnId) {
//         case "first_name":
//         case "last_name":
//         case "name":
//             return "30%";
//         case "email":
//         case "parent_email":
//             return "20%";
//         case "is_active":
//             return "10%"
//         case "is_superuser":
//             return "30%";
//         default:
//             return "auto";
//     }
// }  