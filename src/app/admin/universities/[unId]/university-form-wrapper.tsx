"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import UniversityForm from "./university-form";
import type { University, UniversityFieldSource } from "@/types/admin-universtiy";
import { universityService } from "@/lib/api/university-service";

export default function UniversityFormWrapper({
  university,
  universitySourceData,
}: {
  university: University;
  universitySourceData: UniversityFieldSource[]
}) {
  const queryClient = useQueryClient();

  // Create a mutation for updating university data
  const updateUniversityMutation = useMutation({
    mutationFn: (data: University) => {
      return universityService.updateUniversity(data.id, data);
    },
    onSuccess: (data) => {
      // Invalidate and refetch the university data
      queryClient.invalidateQueries({
        queryKey: ["university", university.id],
      });
      toast.success("University data saved successfully!");
      return true;
    },
    onError: (error) => {
      console.error("Error updating university:", error);
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save university data"
      );
      return false;
    },
  });

  const handleUniversityChange = (updatedUniversity: University) => {
    console.log(
      "Updated university data in parent wrapper:",
      updatedUniversity
    );
  };

  const handleSaveUniversity = async (data: University) => {
    try {
      await updateUniversityMutation.mutateAsync(data);
      return true;
    } catch (error) {
      return false;
    }
  };

  return (
    <UniversityForm
      universityData={university}
      onUniversityChange={handleUniversityChange}
      onSaveUniversity={handleSaveUniversity}
      isSaving={updateUniversityMutation.isPending}
      universitySourceData={universitySourceData}
    />
  );
}
