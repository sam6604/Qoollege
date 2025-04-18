"use client"

import AdminUniversityTable from "@/components/admin/universities/universities-table";
import { ColumnDef } from "@tanstack/react-table";
import { universities } from "@/components/admin/universities/universities-table";
import { Button } from "@/components/ui/button";
import { Edit, Router, Trash } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmationDialog } from "@/components/admin/universities/confirmation-dialog";
import { useState } from "react";

export default function University() {
    const router = useRouter();
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
    const [selectedUniversityId, setSelectedUniversityId] = useState<string | null>(null);

    const handleEdit = (id: string) => {
        console.log(`Editing university with ID: ${id}`);
        // Add your edit logic here
        router.push(`/admin/universities/${id}`)
    };

    const openDeleteDialog = (id: string) => {
        setSelectedUniversityId(id);
        setIsDeleteDialogOpen(true);
    };
    // Define the columns for your university table
    const columns: ColumnDef<any, any>[] = [
        {
            accessorKey: "id",
            header: "ID",
        },
        {
            accessorKey: "name",
            header: "University Name",
        },
        {
            header: "Phone No",
            accessorFn: (row) => row.contact.phone,
            cell: (info) => info.getValue(),
        },
        {
            header: "Email",
            accessorFn: (row) => row.contact.email,
            cell: (info) => info.getValue(),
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
                            onClick={() => handleEdit(row.original.id)}
                            className="h-7 w-7 p-0"
                        >
                            <span className="sr-only">Edit</span>
                            <Edit />
                        </Button>
                    </div>
                );
            },
        },
    ];
    return (
        <>
            <AdminUniversityTable columns={columns} data={universities} />
        </>
    )
}