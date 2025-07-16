"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Trash } from "lucide-react";
import { Relationship } from "@/types/parent-linking";
import { useSession } from "next-auth/react";
import { Badge } from "@/components/ui/badge";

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
    return (
        <div className="space-y-4 w-full">
            <Table className="w-full">
                <TableHeader>
                    <TableRow>
                        <TableHead className="flex items-center space-x-1">
                            <span>Name</span>
                        </TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Date Linked</TableHead>
                        <TableHead>Detach</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody className="w-full">
                    {relationships.map((rel) => {
                        const user = isParent ? rel.student : rel.parent;

                        const fullName = `${user.first_name} ${user.last_name}`;
                        const email = user.email;
                        const date = new Date(rel.created_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                        });

                        return (
                            <TableRow key={rel.relationship_id}>
                                <TableCell>{fullName}</TableCell>
                                <TableCell>{email}</TableCell>
                                <TableCell>
                                    <span className="text-blue-500">
                                        {
                                            isParent ?
                                                <Badge>Student</Badge> :
                                                <Badge>Parent</Badge>
                                        }
                                    </span>
                                </TableCell>
                                <TableCell>{date}</TableCell>
                                <TableCell>
                                    <Button 
                                        onClick={() => onDelete(rel.relationship_id)}
                                        disabled={deletingId === rel.relationship_id}
                                        // variant={"destructive"}
                                    >
                                        <Trash />
                                        <span>{deletingId === rel.relationship_id ? "Removing..." : "Remove"}</span>
                                    </Button>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
