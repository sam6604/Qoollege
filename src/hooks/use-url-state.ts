"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDebounce } from "./use-debounce";
import {
  USER_TYPES,
  PAYMENT_STATUSES,
  AFFILIATE_STATUSES,
  UserType,
  PaymentStatus,
  AffiliateStatus,
  parseUserType,
  parsePaymentStatus,
  parseAffiliateStatus,
} from "@/types/admin/user-management";

export function useUrlState() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // --- prevent infinite loops / re-sync races ---
  const isSyncingRef = useRef(false);

  // Initialize state from URL only once
  const [searchInput, setSearchInputState] = useState(searchParams.get("search") || "");
  const [currentPage, setCurrentPageState] = useState(
    searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1
  );
  const [pageSize, setPageSizeState] = useState(
    searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 50
  );
  const [activeTab, setActiveTabState] = useState(searchParams.get("tab") || "overview");
  const [selectedUserId, setSelectedUserIdState] = useState(
    searchParams.get("selectedUserId") || ""
  );
  const [userType, setUserTypeState] = useState(parseUserType(searchParams.get("userType")));
  const [paymentStatus, setPaymentStatusState] = useState(
    parsePaymentStatus(searchParams.get("paymentStatus"))
  );
  const [affiliateStatus, setAffiliateStatusState] = useState(
    parseAffiliateStatus(searchParams.get("affiliateStatus"))
  );

  const effectiveSearchTerm = useDebounce(searchInput, 300);

  // ----------------- URL UPDATE -----------------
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

      if (
        updates.search !== undefined ||
        updates.userType !== undefined ||
        updates.paymentStatus !== undefined ||
        updates.affiliateStatus !== undefined
      ) {
        if (updates.page === undefined) params.set("page", "1");
      }

      isSyncingRef.current = true; // prevent URL→state loop
      router.push(`${pathname}?${params.toString()}`, { scroll: false });

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 50);
    },
    [searchParams, router, pathname]
  );

  // ----------------- STATE SETTERS -----------------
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
      updateUrl({ pageSize: value, page: 1 });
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
      updateUrl({ selectedUserId: value || undefined });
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
      updateUrl({
        paymentStatus: value === PAYMENT_STATUSES.ALL ? undefined : value,
      });
    },
    [updateUrl]
  );

  const setAffiliateStatus = useCallback(
    (value: AffiliateStatus) => {
      setAffiliateStatusState(value);
      updateUrl({
        affiliateStatus: value === AFFILIATE_STATUSES.ALL ? undefined : value,
      });
    },
    [updateUrl]
  );

  // ----------------- URL → STATE SYNC -----------------
  useEffect(() => {
    if (isSyncingRef.current) return; // skip updates triggered by ourselves

    const urlSearch = searchParams.get("search") || "";
    const urlPage = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const urlPageSize = searchParams.get("pageSize")
      ? parseInt(searchParams.get("pageSize")!)
      : 50;
    const urlTab = searchParams.get("tab") || "overview";
    const urlUserId = searchParams.get("selectedUserId") || "";
    const urlUserType = parseUserType(searchParams.get("userType"));
    const urlPaymentStatus = parsePaymentStatus(searchParams.get("paymentStatus"));
    const urlAffiliateStatus = parseAffiliateStatus(searchParams.get("affiliateStatus"));

    // Only update local state if values actually changed → prevents unnecessary rerenders
    if (urlSearch !== searchInput) setSearchInputState(urlSearch);
    if (urlPage !== currentPage) setCurrentPageState(urlPage);
    if (urlPageSize !== pageSize) setPageSizeState(urlPageSize);
    if (urlTab !== activeTab) setActiveTabState(urlTab);
    if (urlUserId !== selectedUserId) setSelectedUserIdState(urlUserId);
    if (urlUserType !== userType) setUserTypeState(urlUserType);
    if (urlPaymentStatus !== paymentStatus) setPaymentStatusState(urlPaymentStatus);
    if (urlAffiliateStatus !== affiliateStatus) setAffiliateStatusState(urlAffiliateStatus);
  }, [searchParams]);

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
    affiliateStatus,
    setAffiliateStatus,
  };
}