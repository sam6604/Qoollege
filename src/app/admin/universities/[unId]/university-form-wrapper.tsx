"use client";

import { useState, useTransition } from "react";
import { toast } from "react-hot-toast";
import UniversityForm from "./university-form";
import type {
  University,
  UniversityFieldSource,
} from "@/types/admin-universtiy";
import { updateUniversity } from "@/lib/actions/admin/universities";
import { useRouter } from "next/navigation";
import { UniversityUpdatePayload } from "@/types/admin/universities";

export default function UniversityFormWrapper({
  university,
  universitySourceData,
}: {
  university: University;
  universitySourceData: UniversityFieldSource[];
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleUniversityChange = (updatedUniversity: University) => {
    console.log("Updated college data in parent wrapper:", updatedUniversity);
  };

  const handleSaveUniversity = async (data: University) => {
    try {
      startTransition(async () => {
        try {
          await updateUniversity(data.id, data as UniversityUpdatePayload);
          toast.success("College data saved successfully!");
          router.refresh();
        } catch (error) {
          console.error("Error updating college:", error);
          toast.error(
            error instanceof Error
              ? error.message
              : "Failed to save college data"
          );
        }
      });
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
      isSaving={isPending}
      universitySourceData={universitySourceData}
    />
  );
}
