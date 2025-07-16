"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Invitation } from "@/types/parent-linking";
import { ColumnDef, getCoreRowModel, useReactTable, flexRender } from "@tanstack/react-table";
import { ScrollArea } from "@/components/ui/scroll-area";

interface PendingInvitationsTabProps {
    invitations: Invitation[];
    onAccept: (invitation_code: string) => void;
    onReject: (invitation_code: string) => void;
    acceptingCode: string | null;
    rejectingCode: string | null;
}

export default function PendingInvitationsTab({
    invitations,
    onAccept,
    onReject,
    acceptingCode,
    rejectingCode
}: PendingInvitationsTabProps) {
    const columns: ColumnDef<Invitation>[] = [
        {
            header: "Name",
            accessorFn: row => {
                return `${row.sender.first_name} ${row.sender.last_name}`;
            },
        },
        {
            header: "Email",
            accessorFn: row => row.sender.email,
        },
        {
            header: "Role",
            accessorFn: row => row.sender.role,
        },
        {
            header: "Received At",
            accessorFn: row => {
                const date = new Date(row.created_at).toLocaleDateString("en-US", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                });
                return date
            }
        },
        {
            header: "Actions",
            id: "actions",
            cell: ({ row }) => {
                const invitation = row.original
                const isProcessing =
                    acceptingCode === invitation.invitation_code ||
                    rejectingCode === invitation.invitation_code

                return (
                    <div className="flex gap-2">
                        <Button
                            onClick={() => onAccept(invitation.invitation_code)}
                            size="sm"
                            disabled={isProcessing}
                        >
                            {acceptingCode === invitation.invitation_code
                                ? "Accepting..."
                                : "Accept"}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => onReject(invitation.invitation_code)}
                            size="sm"
                            disabled={isProcessing}
                        >
                            {rejectingCode === invitation.invitation_code
                                ? "Rejecting..."
                                : "Reject"}
                        </Button>
                    </div>
                )
            },
        },
    ]

    const table = useReactTable({
        data: invitations,
        columns,
        getCoreRowModel: getCoreRowModel(),
    })
    return (
        <div className="rounded-md border w-full mt-4">
            <ScrollArea className="max-h-[400px]">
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
                        {
                            table.getRowModel().rows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={columns.length} className="text-center">
                                        No invitations have been received yet.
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
                            )
                        }
                    </TableBody>
                </Table>
            </ScrollArea>
        </div>

    );
}
