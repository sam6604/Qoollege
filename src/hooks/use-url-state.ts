"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDebounce } from "./use-debounce";
import { USER_TYPES, PAYMENT_STATUSES, UserType, PaymentStatus, parseUserType, parsePaymentStatus } from "@/types/admin/user-management";

export function useUrlState() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // Initialize state from URL params
  const [searchInput, setSearchInputState] = useState<string>(
    searchParams.get("search") || ""
  );
  const [currentPage, setCurrentPageState] = useState<number>(
    searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1
  );
  const [pageSize, setPageSizeState] = useState<number>(
    searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 50
  );
  const [activeTab, setActiveTabState] = useState<string>(
    searchParams.get("tab") || "overview"
  );
  const [selectedUserId, setSelectedUserIdState] = useState<string>(
    searchParams.get("userId") || ""
  );
  const [userType, setUserTypeState] = useState<UserType>(
    parseUserType(searchParams.get("userType"))
  );
  const [paymentStatus, setPaymentStatusState] = useState<PaymentStatus>(
    parsePaymentStatus(searchParams.get("paymentStatus"))
  );

  // Debounce search input for effective search term
  const effectiveSearchTerm = useDebounce(searchInput, 300);

  // Update URL when state changes
  const updateUrl = useCallback(
    (updates: Record<string, string | number | undefined>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(updates).forEach(([key, value]) => {
        if (value === undefined || value === "" || value === null) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });

      // Reset to page 1 when search or filters change (except when explicitly setting page)
      if (updates.search !== undefined || updates.userType !== undefined || updates.paymentStatus !== undefined) {
        if (updates.page === undefined) {
          params.set("page", "1");
        }
      }

      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [searchParams, router, pathname]
  );

  // Sync state setters that update URL
  const setSearchInput = useCallback(
    (value: string) => {
      setSearchInputState(value);
      updateUrl({ search: value || undefined });
    },
    [updateUrl]
  );

  const setCurrentPage = useCallback(
    (value: number) => {
      setCurrentPageState(value);
      updateUrl({ page: value });
    },
    [updateUrl]
  );

  const setPageSize = useCallback(
    (value: number) => {
      setPageSizeState(value);
      updateUrl({ pageSize: value });
    },
    [updateUrl]
  );

  const setActiveTab = useCallback(
    (value: string) => {
      setActiveTabState(value);
      updateUrl({ tab: value });
    },
    [updateUrl]
  );

  const setSelectedUserId = useCallback(
    (value: string) => {
      setSelectedUserIdState(value);
      updateUrl({ userId: value || undefined });
    },
    [updateUrl]
  );

  const setUserType = useCallback(
    (value: UserType) => {
      setUserTypeState(value);
      updateUrl({ userType: value === USER_TYPES.ALL ? undefined : value });
    },
    [updateUrl]
  );

  const setPaymentStatus = useCallback(
    (value: PaymentStatus) => {
      setPaymentStatusState(value);
      updateUrl({ paymentStatus: value === PAYMENT_STATUSES.ALL ? undefined : value });
    },
    [updateUrl]
  );

  // Sync state from URL when searchParams change (e.g., browser back/forward)
  useEffect(() => {
    const urlSearch = searchParams.get("search") || "";
    const urlPage = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const urlPageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 50;
    const urlTab = searchParams.get("tab") || "overview";
    const urlUserId = searchParams.get("userId") || "";
    const urlUserType = parseUserType(searchParams.get("userType"));
    const urlPaymentStatus = parsePaymentStatus(searchParams.get("paymentStatus"));

    if (urlSearch !== searchInput) setSearchInputState(urlSearch);
    if (urlPage !== currentPage) setCurrentPageState(urlPage);
    if (urlPageSize !== pageSize) setPageSizeState(urlPageSize);
    if (urlTab !== activeTab) setActiveTabState(urlTab);
    if (urlUserId !== selectedUserId) setSelectedUserIdState(urlUserId);
    if (urlUserType !== userType) setUserTypeState(urlUserType);
    if (urlPaymentStatus !== paymentStatus) setPaymentStatusState(urlPaymentStatus);
  }, [searchParams, searchInput, currentPage, pageSize, activeTab, selectedUserId, userType, paymentStatus]);

  return {
    searchInput,
    setSearchInput,
    effectiveSearchTerm,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    activeTab,
    setActiveTab,
    selectedUserId,
    setSelectedUserId,
    userType,
    setUserType,
    paymentStatus,
    setPaymentStatus,
  };
}
