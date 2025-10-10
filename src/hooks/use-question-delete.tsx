"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";

export function useQuestionDelete(questionId: string) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const session = useSession();

  const handleDeleteQuestion = async () => {
    if (!session.data?.backendToken) return;
    setLoading(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_PORTAL_URL}/api/v1/questions/${questionId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${session.data.backendToken}`,
          },
        }
      );

      if (!response.ok) throw new Error("Failed to delete question");

      router.push("/admin/analytics-dashboard");
      toast.success("Question deleted successfully");
    } catch (error) {
      console.error("Error deleting question:", error);
      toast.error("Failed to delete question");
    } finally {
      setLoading(false);
      setIsDialogOpen(false);
    }
  };

  return {
    isDialogOpen,
    setIsDialogOpen,
    loading,
    handleDeleteQuestion,
  };
}
