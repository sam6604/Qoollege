"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { X } from "lucide-react";

interface AccountLinkingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requests: {
    name: string;
    email: string;
    timestamp: string;
    invitation_code: string;
  }[];
  onAccept: (invitation_code: string) => void;
  onReject: (invitation_code: string) => void;
}

export function InvitationReceivedDialog({
  open,
  onOpenChange,
  requests,
  onAccept,
  onReject,
}: AccountLinkingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="flex-row items-center justify-between space-y-0 space-x-4">
          <DialogTitle className="text-xl">
            New Account Linking Requests Received
          </DialogTitle>
        </DialogHeader>

        {requests.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            No pending requests.
          </div>
        ) : (
          <div className="flex flex-col gap-6 max-h-[70vh] overflow-y-auto mt-4">
            {requests.map((request, index) => (
              <div
                key={request.invitation_code}
                className="border p-4 rounded-md shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between space-x-4">
                  <div className="flex items-start space-x-4">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback>{request.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <h4 className="text-base font-semibold">
                        {request.name}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {request.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm text-muted-foreground whitespace-nowrap">
                    {request.timestamp}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
                  <Button
                    className="flex-1 sm:flex-none sm:min-w-[120px]"
                    onClick={() => onAccept(request.invitation_code)}
                  >
                    Accept
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1 sm:flex-none sm:min-w-[120px]"
                    onClick={() => onReject(request.invitation_code)}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
