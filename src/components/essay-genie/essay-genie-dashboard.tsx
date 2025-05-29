"use client"

import { ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "../ui/button";
import { useRouter } from "next/navigation";

export interface UniversityProgramStatsProps<TData> {
    columns: ColumnDef<TData, any>[];
    data: TData[];
}

export default function EssayGenieDashboardTable<TData>({
    columns,
    data,
}: UniversityProgramStatsProps<TData>) {
    const table = useReactTable({
        data,
        columns,
        getCoreRowModel: getCoreRowModel(),
    })

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold">Program-level insights at a glance.</h2>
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
                                                        {/* {header.column.getCanSort() && (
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
                                                        )} */}
                                                    </div>
                                                )}
                                            </TableHead>
                                        );
                                    })}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody>
                            {
                                table.getRowModel().rows?.length ? (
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
                                ) : table.getRowModel().rows.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={columns?.length ?? 1}
                                            className="h-24 text-center"
                                        >
                                            No essays found. Click the Start button to create one.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    <TableRow>
                                        <TableCell
                                            colSpan={columns?.length ?? 1}
                                            className="h-24 text-center"
                                        >
                                            No results found.
                                        </TableCell>
                                    </TableRow>
                                )
                            }
                        </TableBody>
                    </Table>
                </div>
            </div>
        </div>
    )
}


function getColumnWidth(columnId: string): string {
    switch (columnId) {
        case "university_name":
            return "30%";
        case "program_name":
            return "25%";
        case "total_piq_submissions":
        case "total_ucqs_generated":
        case "total_ucqs_answered":
            return "15%";
        default:
            return "auto";
    }
}