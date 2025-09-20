"use client";

import FlatFeePricingTab from "@/components/admin/universities/flat-fee-pricing/FlatFeePricingTab";
import type { University } from "@/types/admin-universtiy";

interface FlatFeePricingTabWrapperProps {
  university: University;
  onSave: () => void;
  isSaving?: boolean;
  onHelpClick?: () => void;
}

export default function FlatFeePricingTabWrapper({
  university,
  onSave,
  isSaving = false,
  onHelpClick,
}: FlatFeePricingTabWrapperProps) {
  return (
    <FlatFeePricingTab
      university={university}
      onSave={onSave}
      isSaving={isSaving}
      onHelpClick={onHelpClick}
    />
  );
}