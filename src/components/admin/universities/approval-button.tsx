"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { requestApproval } from "@/lib/actions/admin/universities";

export default function ApprovalButton({
  universityId,
}: {
  universityId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleRequestApproval = () => {
    if (!universityId) {
      toast.error("College ID is missing");
      return;
    }

    startTransition(async () => {
      try {
        await requestApproval([universityId]);
        toast.success("Approval request submitted successfully");
        router.refresh();
      } catch (error) {
        console.error("Error requesting approval:", error);
        toast.error("Failed to request approval. Please try again.");
      }
    });
  };

  return (
    <Button
      onClick={handleRequestApproval}
      disabled={isPending}
      className="ml-auto"
    >
      {isPending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Requesting...
        </>
      ) : (
        "Request for Approval"
      )}
    </Button>
  );
}
