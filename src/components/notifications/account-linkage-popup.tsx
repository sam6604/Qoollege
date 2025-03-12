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
  request: {
    name: string;
    email: string;
    avatarUrl: string;
    timestamp: string;
  };
  onAccept: () => void;
  onDelete: () => void;
}

export function AccountLinkingDialog({
  open,
  onOpenChange,
  request,
  onAccept,
  onDelete,
}: AccountLinkingDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="flex-row items-center justify-between space-y-0 space-x-4">
          <DialogTitle className="text-xl">
            New Account Linking Requests
          </DialogTitle>
        </DialogHeader>
        <div className="flex items-start justify-between space-x-4 pt-4">
          <div className="flex items-start space-x-4">
            <Avatar className="h-12 w-12">
              <AvatarImage src={request.avatarUrl} alt={request.name} />
              <AvatarFallback>{request?.name?.charAt(0)}</AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <h4 className="text-base font-semibold">{request.name}</h4>
              <p className="text-sm text-muted-foreground">{request.email}</p>
            </div>
          </div>
          <span className="text-sm text-muted-foreground whitespace-nowrap">
            {request.timestamp}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 mt-6">
          <Button
            className="flex-1 sm:flex-none sm:min-w-[120px]"
            onClick={onAccept}
          >
            Accept
          </Button>
          <Button
            variant="outline"
            className="flex-1 sm:flex-none sm:min-w-[120px]"
            onClick={onDelete}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
