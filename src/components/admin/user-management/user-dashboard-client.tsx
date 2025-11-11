"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebounce } from "@/hooks/use-debounce";
import UserList from "./user-list/user-list";
import OverviewTab from "./tabs/overview-tab";
import OllieTab from "./tabs/ollie-tab";
import EssayGenieTab from "./tabs/essay-genie-tab";
import { UserForAdmin } from "@/types/user";
import { sanitizeDatabaseRows } from "@/lib/utils/data-sanitization";

interface UserDashboardClientProps {
  initialUsers: UserForAdmin[];
  totalCount: number;
  currentUserRoles?: string[];
}

export default function UserDashboardClient({
  initialUsers,
  totalCount,
  currentUserRoles,
}: UserDashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  // Track if we're syncing from URL to prevent loops
  const isSyncingFromUrl = useRef(false);

  // Add selectedUserId to URL params
  const [selectedUserId, setSelectedUserId] = useState(
    searchParams.get("selectedUserId") || ""
  );

  // Update selectedUser initialization
  const [selectedUser, setSelectedUser] = useState<UserForAdmin | undefined>(
    initialUsers.find(user => user.id === selectedUserId) || initialUsers[0]
  );
  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") || ""
  );
  const [currentPage, setCurrentPage] = useState(
    parseInt(searchParams.get("page") || "1")
  );
  const [pageSize, setPageSize] = useState(
    parseInt(searchParams.get("pageSize") || "50")
  );
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "overview"
  );
  const [userType, setUserType] = useState(
    searchParams.get("userType") || "ALL"
  );
  const [paymentStatus, setPaymentStatus] = useState(
    searchParams.get("paymentStatus") || "ALL"
  );

  // Debounce search input with 500ms delay
  const debouncedSearchTerm = useDebounce(searchInput, 500);

  // Only include search term in query if it's at least 2 characters
  const effectiveSearchTerm =
    debouncedSearchTerm.trim().length >= 2 ? debouncedSearchTerm : "";

  // Function to update URL parameters - memoized without searchParams dependency
  const updateUrlParams = useCallback((params: {
    search?: string;
    page?: number;
    pageSize?: number;
    tab?: string;
    selectedUserId?: string;
    userType?: string;
    paymentStatus?: string;
  }) => {
    // Don't update URL if we're currently syncing from URL
    if (isSyncingFromUrl.current) return;

    const currentParams = new URLSearchParams(window.location.search);

    if (params.search !== undefined) {
      if (params.search.trim()) {
        currentParams.set("search", params.search);
      } else {
        currentParams.delete("search");
      }
    }

    if (params.page !== undefined) {
      if (params.page > 1) {
        currentParams.set("page", params.page.toString());
      } else {
        currentParams.delete("page");
      }
    }

    if (params.pageSize !== undefined) {
      if (params.pageSize !== 50) {
        currentParams.set("pageSize", params.pageSize.toString());
      } else {
        currentParams.delete("pageSize");
      }
    }

    if (params.tab !== undefined) {
      if (params.tab !== "overview") {
        currentParams.set("tab", params.tab);
      } else {
        currentParams.delete("tab");
      }
    }

    if (params.selectedUserId !== undefined) {
      if (params.selectedUserId) {
        currentParams.set("selectedUserId", params.selectedUserId);
      } else {
        currentParams.delete("selectedUserId");
      }
    }

    if (params.userType !== undefined) {
      if (params.userType !== "ALL") {
        currentParams.set("userType", params.userType);
      } else {
        currentParams.delete("userType");
      }
    }

    if (params.paymentStatus !== undefined) {
      if (params.paymentStatus !== "ALL") {
        currentParams.set("paymentStatus", params.paymentStatus);
      } else {
        currentParams.delete("paymentStatus");
      }
    }

    const newUrl = `${window.location.pathname}?${currentParams.toString()}`;
    router.replace(newUrl, { scroll: false });
  }, [router]);

  // Sync state FROM URL when searchParams changes (one-way: URL → State)
  useEffect(() => {
    isSyncingFromUrl.current = true;
    
    const urlSearch = searchParams.get("search") || "";
    const urlPage = parseInt(searchParams.get("page") || "1");
    const urlPageSize = parseInt(searchParams.get("pageSize") || "50");
    const urlTab = searchParams.get("tab") || "overview";
    const urlSelectedUserId = searchParams.get("selectedUserId") || "";
    const urlUserType = searchParams.get("userType") || "ALL";
    const urlPaymentStatus = searchParams.get("paymentStatus") || "ALL";
    

    if (urlSearch !== searchInput) setSearchInput(urlSearch);
    if (urlPage !== currentPage) setCurrentPage(urlPage);
    if (urlPageSize !== pageSize) setPageSize(urlPageSize);
    if (urlTab !== activeTab) setActiveTab(urlTab);
    if (urlSelectedUserId !== selectedUserId) setSelectedUserId(urlSelectedUserId);
    if (urlUserType !== userType) setUserType(urlUserType);
    if (urlPaymentStatus !== paymentStatus) setPaymentStatus(urlPaymentStatus);
    
    // Reset the flag after state updates
    setTimeout(() => {
      isSyncingFromUrl.current = false;
    }, 0);
  }, [searchParams, selectedUserId]);

  // Update URL when debounced search term changes (one-way: State → URL)
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const currentUrlSearch = searchParams.get("search") || "";
    if (debouncedSearchTerm !== currentUrlSearch) {
      updateUrlParams({ search: debouncedSearchTerm, page: 1 });
      setCurrentPage(1); // Reset page when search changes
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchTerm, updateUrlParams]);

  // Update URL when page changes (one-way: State → URL)
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const urlPage = parseInt(searchParams.get("page") || "1");
    if (currentPage !== urlPage) {
      updateUrlParams({ page: currentPage });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, updateUrlParams]);

  const safeUsers = sanitizeDatabaseRows(initialUsers);

  // set selected user to null when filter changes
  useEffect(() => {
    if (!safeUsers.length) return; // no users to show, nothing to select
  
    if (
      !selectedUser ||
      !safeUsers.some((u) => u.id === selectedUser.id)
    ) {
      const firstUser = safeUsers[0];
      // convert to plain object to avoid serialization issues
      const plainUser = JSON.parse(JSON.stringify(firstUser));
      setSelectedUser(plainUser);
      setSelectedUserId(plainUser.id);
      localStorage.setItem("selectedUser", JSON.stringify(plainUser));
    }
  }, [safeUsers, selectedUser]);

  // Update URL when page size changes (one-way: State → URL)
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const urlPageSize = parseInt(searchParams.get("pageSize") || "50");
    if (pageSize !== urlPageSize) {
      updateUrlParams({ pageSize: pageSize, page: 1 });
      setCurrentPage(1); // Reset page when page size changes
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, updateUrlParams]);

  // Update URL when user selection changes
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const urlSelectedUserId = searchParams.get("selectedUserId") || "";
    if (selectedUserId !== urlSelectedUserId) {
      updateUrlParams({ selectedUserId: selectedUserId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUserId, updateUrlParams]);

  // Update URL when user type filter changes
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const urlUserType = searchParams.get("userType") || "ALL";
    if (userType !== urlUserType) {
      updateUrlParams({ userType: userType, page: 1 });
      setCurrentPage(1); // Reset page when filter changes
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userType, updateUrlParams]);

  // Update URL when payment status filter changes
  useEffect(() => {
    if (isSyncingFromUrl.current) return;
    
    const urlPaymentStatus = searchParams.get("paymentStatus") || "ALL";
    if (paymentStatus !== urlPaymentStatus) {
      updateUrlParams({ paymentStatus: paymentStatus, page: 1 });
      setCurrentPage(1); // Reset page when filter changes
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentStatus, updateUrlParams]);

  const handleUserDeleted = useCallback(() => {
    // Clear the selected user if it was the deleted user
    setSelectedUser(undefined);
  }, []);

  const handleRoleUpdate = useCallback((rolesToAdd: string[], rolesToRemove: string[], isSuccess?: boolean, updatedUser?: UserForAdmin) => {
    // Update the selected user with new role data if provided
    // if (updatedUser && selectedUser) {
    //   setSelectedUser({
    //     ...selectedUser,
    //     roles: updatedUser.roles
    //   });
    // }

    console.log("updatedUser", updatedUser);
    console.log("selectedUser", selectedUser);
    if (updatedUser && selectedUser) {
      const wasSuperuser = selectedUser.roles.includes("superuser"); // check current user
      const newRoles = wasSuperuser
        ? Array.from(new Set([...updatedUser.roles, "superuser"])) // retain superuser
        : updatedUser.roles; // just use the updated roles
    
      setSelectedUser({
        ...selectedUser,
        roles: newRoles
      });
    }
    
    
    
    // Refresh the page on successful role update to ensure data consistency
    if (isSuccess) {
      router.refresh();
    }
  }, [router, selectedUser]);

  const handleUserSelect = useCallback((user: UserForAdmin) => {
    setSelectedUser(user);
    setSelectedUserId(user.id);
    updateUrlParams({ selectedUserId: user.id });
  }, [updateUrlParams]);

  const handleTabChange = useCallback((value: string) => {
    setActiveTab(value);
    // Don't update URL if syncing from URL
    if (!isSyncingFromUrl.current) {
      updateUrlParams({ tab: value });
    }
  }, [updateUrlParams]);
  console.log("selectedUser", selectedUser);
  console.log("initialUsers", initialUsers);


  return (
    <div className="h-[calc(100vh-5rem)] w-full flex flex-col overflow-hidden mt-4">
      {/* Main content container */}
      <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
        {/* Left side - Student list (320px width) */}
        <div className="w-80 flex flex-col bg-white rounded-lg border shadow-sm min-h-0">
          <UserList
            users={safeUsers}
            totalCount={totalCount}
            selectedUser={selectedUser}
            searchInput={searchInput}
            setSearchInput={setSearchInput}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
            pageSize={pageSize}
            setPageSize={setPageSize}
            onUserSelect={handleUserSelect}
            onUserDeleted={handleUserDeleted}
            effectiveSearchTerm={effectiveSearchTerm}
            userType={userType}
            setUserType={setUserType}
            paymentStatus={paymentStatus}
            setPaymentStatus={setPaymentStatus}
          />
        </div>

        {/* Right side - Tab content (75% width) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-col h-full">
            {/* Tab navigation - fixed at top */}
            <TabsList className="grid w-full grid-cols-3 mb-4 flex-shrink-0">
              <TabsTrigger value="overview" className="text-xs">
                Overview & Recommendations
              </TabsTrigger>
              <TabsTrigger value="ollie" className="text-xs">
                Ollie
              </TabsTrigger>
              <TabsTrigger value="essay-genie" className="text-xs">
                Essay Genie
              </TabsTrigger>
            </TabsList>

            {/* Tab content - scrollable area */}
            <div className="flex-1 overflow-hidden min-h-0">
              <TabsContent
                value="overview"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {selectedUser && (
                    <OverviewTab
                      userDetails={selectedUser}
                      onUserDeleted={handleUserDeleted}
                      currentUserRoles={currentUserRoles}
                      onRoleUpdate={handleRoleUpdate}
                    />
                  )}
                </div>
              </TabsContent>

              <TabsContent
                value="ollie"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {selectedUser && <OllieTab userDetails={selectedUser} />}
                </div>
              </TabsContent>

              <TabsContent
                value="essay-genie"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {selectedUser && <EssayGenieTab userDetails={selectedUser} />}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </div>
    </div>
  );
}


