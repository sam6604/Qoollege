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
  currentUser?: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    currentGrade: string | null;
  };
}

export function LinkedSidebarWrapper({
  defaultSubscriptionActive,
  userRoles,
  scid,
  currentUserId,
  currentUser,
}: LinkedSidebarWrapperProps) {
  type LinkageType = "GENERAL" | "COUNSELOR";
  const searchParams = useSearchParams();
  const { selectedStudentId } = useLinkedAccount();
  const [effectiveSubscriptionActive, setEffectiveSubscriptionActive] =
    useState(defaultSubscriptionActive);
  const [effectiveScid, setEffectiveScid] = useState(scid);
  const [effectiveLinkageType, setEffectiveLinkageType] =
    useState<LinkageType | undefined>(undefined);  const isLinked = userRoles.includes("LINKED");
  const isCounselor = userRoles.includes("COUNSELOR");
  const hasStudentRole = userRoles.includes("STUDENT");

  // Users who can view student accounts (either LINKED or COUNSELOR)
  const canViewStudentAccounts = isLinked || isCounselor;

  useEffect(() => {
    // Get studentId from URL (preferred) or context
    const urlStudentId = searchParams.get("studentId");
    const effectiveStudentId = urlStudentId || selectedStudentId;

    // Determine if we're viewing a linked/counselor account
    // For STUDENT+LINKED users: only fetch if viewing someone else
    // For LINKED-only or COUNSELOR users: fetch when a student is selected
    const isViewingLinkedAccount =
      canViewStudentAccounts &&
      (hasStudentRole
        ? effectiveStudentId && effectiveStudentId !== currentUserId
        : effectiveStudentId !== null);

    // If user is viewing a linked account, fetch that student's subscription
    if (isViewingLinkedAccount && effectiveStudentId) {
      const fetchStudentSubscription = async () => {
        try {
          const response = await fetch(
            `/api/linked-accounts/student-subscription?studentId=${effectiveStudentId}`
          );
          if (response.ok) {
            const data = await response.json();
            setEffectiveSubscriptionActive(data.subscriptionActive);
            setEffectiveScid(data.scid);
            setEffectiveLinkageType(data.linkageType);
          }
        } catch (error) {
          console.error("Failed to fetch student subscription:", error);
        }
      };

      fetchStudentSubscription();
    } else {
      // Reset to default if viewing own account or not viewing linked account
      setEffectiveSubscriptionActive(defaultSubscriptionActive);
      setEffectiveScid(scid);
      setEffectiveLinkageType(undefined);
    }
  }, [
    searchParams,
    selectedStudentId,
    canViewStudentAccounts,
    hasStudentRole,
    currentUserId,
    defaultSubscriptionActive,
    scid,
  ]);

  return (
    <AppSidebar
      subscriptionActive={effectiveSubscriptionActive}
      userRoles={userRoles}
      scid={effectiveScid}
      linkageType={effectiveLinkageType as LinkageType}
      currentUser={currentUser}
    />
  );
}
