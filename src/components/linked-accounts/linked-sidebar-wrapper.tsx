"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLinkedAccount } from "@/contexts/linked-account-context";
import { AppSidebar } from "@/components/layout/sidebar";

interface LinkedSidebarWrapperProps {
  defaultSubscriptionActive: boolean;
  userRoles: string[];
  scid?: string;
  currentUserId: string;
}

export function LinkedSidebarWrapper({
  defaultSubscriptionActive,
  userRoles,
  scid,
  currentUserId,
}: LinkedSidebarWrapperProps) {
  const searchParams = useSearchParams();
  const { selectedStudentId } = useLinkedAccount();
  const [effectiveSubscriptionActive, setEffectiveSubscriptionActive] =
    useState(defaultSubscriptionActive);
  const [effectiveScid, setEffectiveScid] = useState(scid);
  const isLinked = userRoles.includes("LINKED");

  useEffect(() => {
    // Get studentId from URL (preferred) or context
    const urlStudentId = searchParams.get("studentId");
    const effectiveStudentId = urlStudentId || selectedStudentId;

    // If user is LINKED and has selected a student, fetch that student's subscription
    if (
      isLinked &&
      effectiveStudentId &&
      effectiveStudentId !== currentUserId
    ) {
      const fetchStudentSubscription = async () => {
        try {
          const response = await fetch(
            `/api/linked-accounts/student-subscription?studentId=${effectiveStudentId}`
          );
          if (response.ok) {
            const data = await response.json();
            setEffectiveSubscriptionActive(data.subscriptionActive);
            setEffectiveScid(data.scid);
          }
        } catch (error) {
          console.error("Failed to fetch student subscription:", error);
        }
      };

      fetchStudentSubscription();
    } else {
      // Reset to default if viewing own account or not linked
      setEffectiveSubscriptionActive(defaultSubscriptionActive);
      setEffectiveScid(scid);
    }
  }, [
    searchParams,
    selectedStudentId,
    isLinked,
    currentUserId,
    defaultSubscriptionActive,
    scid,
  ]);

  return (
    <AppSidebar
      subscriptionActive={effectiveSubscriptionActive}
      userRoles={userRoles}
      scid={effectiveScid}
    />
  );
}
