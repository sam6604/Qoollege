"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import {
  approveUniversities,
  rejectUniversities,
} from "@/lib/actions/admin/universities";

export default function ApproveRejectButton({
  universityId,
}: {
  universityId: string;
}) {
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleApprove = () => {
    if (!universityId) {
      toast.error("College ID is missing");
      return;
    }

    setIsApproving(true);
    startTransition(async () => {
      try {
        await approveUniversities([universityId]);
        toast.success("College approved successfully");
        router.refresh();
      } catch (error) {
        console.error("Error approving college:", error);
        toast.error("Failed to approve college. Please try again.");
      } finally {
        setIsApproving(false);
      }
    });
  };

  const handleReject = () => {
    if (!universityId) {
      toast.error("College ID is missing");
      return;
    }

    setIsRejecting(true);
    startTransition(async () => {
      try {
        await rejectUniversities([universityId]);
        toast.success("College rejected successfully");
        router.refresh();
      } catch (error) {
        console.error("Error rejecting college:", error);
        toast.error("Failed to reject college. Please try again.");
      } finally {
        setIsRejecting(false);
      }
    });
  };

  return (
    <div className="flex items-center gap-2 ml-auto">
      <Button
        variant="outline"
        onClick={handleReject}
        disabled={isApproving || isRejecting || isPending}
        className="ml-auto"
      >
        {isRejecting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Rejecting...
          </>
        ) : (
          "Reject"
        )}
      </Button>
      <Button
        onClick={handleApprove}
        disabled={isRejecting || isApproving || isPending}
        className="ml-auto"
      >
        {isApproving ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Approving...
          </>
        ) : (
          "Approve"
        )}
      </Button>
    </div>
  );
}
