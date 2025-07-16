"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Invitation } from "@/types/parent-linking";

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
    return (
        <div className="space-y-4 w-full">
            <Table className="w-full">
                <TableHeader>
                    <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Received At</TableHead>
                        <TableHead>Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {invitations.map((inv) => {
                        const fullName = `${inv.sender.first_name} ${inv.sender.last_name}`;
                        const email = inv.sender.email;
                        const role = inv.sender.role;
                        const time = new Date(inv.created_at).toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                        });

                        return (
                            <TableRow key={inv.invitation_id}>
                                <TableCell>{fullName}</TableCell>
                                <TableCell>{email}</TableCell>
                                <TableCell>{role}</TableCell>
                                <TableCell>{time}</TableCell>
                                <TableCell>
                                    <div className="flex gap-2">
                                        <Button onClick={() => onAccept(inv.invitation_code)} size="sm" disabled={acceptingCode === inv.invitation_code || rejectingCode === inv.invitation_code}>
                                            {acceptingCode === inv.invitation_code ? "Accepting..." : "Accept"}
                                        </Button>
                                        <Button variant="outline" onClick={() => onReject(inv.invitation_code)} size="sm" disabled={acceptingCode === inv.invitation_code || rejectingCode === inv.invitation_code}>
                                            {rejectingCode === inv.invitation_code ? "Rejecting..." : "Reject"}
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </div>
    );
}
