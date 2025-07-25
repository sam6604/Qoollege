"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Trash } from "lucide-react";
import { Relationship, RelationshipsResponse } from "@/types/parent-linking";
import { useSession } from "next-auth/react";
import { Badge } from "@/components/ui/badge";
import { ColumnDef, getCoreRowModel, useReactTable, flexRender } from "@tanstack/react-table";
import { ScrollArea } from "@/components/ui/scroll-area";

interface LinkedAccountsTabProps {
    relationships: Relationship[];
    onDelete: (relationshipId: string) => void;
    session: ReturnType<typeof useSession>;
    deletingId: string | null;
}

export default function LinkedAccountsTab({
    relationships,
    onDelete,
    session,
    deletingId
}: LinkedAccountsTabProps) {
    const isParent = session.data?.user.roles.includes("PARENT");

    const columns: ColumnDef<RelationshipsResponse["relationships"][0]>[] = [
        {
            header: "Name",
            accessorFn: row => {
                const target = isParent ? row.student : row.parent
                return `${target.first_name} ${target.last_name}`
            },
        },
        {
            header: "Email",
            accessorFn: row => {
                const target = isParent ? row.student : row.parent
                return target.email
            },
        },
        {
            header: "Role",
            id: "linked-role",
            cell: () => (
                <span className="text-blue-500">
                    {isParent ? <Badge>Student</Badge> : <Badge>Parent</Badge>}
                </span>
            ),
        },
        {
            header: "Date Linked",
            accessorFn: row => {
                const date = new Date(row.created_at).toLocaleDateString("en-US", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                });
                return date
            },
        },
        {
            header: "Detach",
            id: "detach",
            cell: ({ row }) => (
                <Button
                    size="sm"
                    // variant="destructive"
                    onClick={() => onDelete(row.original.relationship_id)}
                    disabled={deletingId === row.original.relationship_id}
                >
                    {deletingId === row.original.relationship_id ? "Removing..." : "Remove"}
                </Button>
            ),
        },
    ]

    const table = useReactTable({
        data: relationships,
        columns,
        getCoreRowModel: getCoreRowModel(),
    })

    return (
        <div className="rounded-md border w-full mt-4">
            <ScrollArea className="max-h-[400px] w-full">
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map(headerGroup => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map(header => (
                                    <TableHead key={header.id}>
                                        {flexRender(header.column.columnDef.header, header.getContext())}
                                    </TableHead>
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={columns.length} className="text-center">
                                You don’t have any linked accounts yet. Send an invite to get started.
                                </TableCell>
                            </TableRow>
                        ) : (
                            table.getRowModel().rows.map(row => (
                                <TableRow key={row.id}>
                                    {row.getVisibleCells().map(cell => (
                                        <TableCell key={cell.id}>
                                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </ScrollArea>
        </div>
    );
}
