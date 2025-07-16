"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { SentInvitation } from "@/types/parent-linking";

interface InvitationSentTabProps {
  invitations: SentInvitation[];
}

export default function InvitationSentTab({ invitations }: InvitationSentTabProps) {
  return (
    <div className="space-y-4 w-full">
      <Table className="w-full">
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Sent At</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((invitation) => {
            const fullName = `${invitation.recipient_first_name} ${invitation.recipient_last_name}`;
            const email = invitation.recipient_email;
            const role = invitation.recipient_role;
            const status = invitation.status;
            const sentAt = new Date(invitation.created_at).toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            });

            return (
              <TableRow key={invitation.invitation_id}>
                <TableCell className="flex items-center space-x-3">
                  <span>{fullName}</span>
                </TableCell>
                <TableCell>{email}</TableCell>
                <TableCell>{role}</TableCell>
                <TableCell className="capitalize">{status}</TableCell>
                <TableCell>{sentAt}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
