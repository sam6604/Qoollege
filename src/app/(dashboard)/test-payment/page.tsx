"use client";

import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { useState } from "react";

export default function TestPaymentPage() {
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(true);
  return (
    <UpgradePopup
      isOpen={isUpgradePopupOpen}
      onClose={() => setIsUpgradePopupOpen(false)}
    />
  );
}
