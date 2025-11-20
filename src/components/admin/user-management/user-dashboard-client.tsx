// src/components/admin/user-management/user-dashboard-client.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlState } from "@/hooks/use-url-state";
import UserList from "./user-list/user-list";
import OverviewTab from "./tabs/overview-tab";
import OllieTab from "./tabs/ollie-tab";
import EssayGenieTab from "./tabs/essay-genie-tab";
import { UserForAdmin } from "@/types/user";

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
  // Use URL state hook for all URL-synced state
  const {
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
  } = useUrlState();

  const safeUsers = initialUsers;

  // Selected user state management (component-specific logic)
  const [selectedUser, setSelectedUser] = useState<UserForAdmin | undefined>(
    initialUsers.find(user => user.id === selectedUserId) || initialUsers[0]
  );
  
  const hasInitializedUser = useRef(false);
  const isAutoSelectedUser = useRef(false);
  const [dataLoadedForAutoSelected, setDataLoadedForAutoSelected] = useState(false);

  // Initialize user selection from URL or first user
  useEffect(() => {
    if (hasInitializedUser.current) return;
    
    const userFromUrl = safeUsers.find(u => u.id === selectedUserId);
    const fallbackUser = safeUsers[0];
    const userToSelect = userFromUrl || fallbackUser;
    
    if (!userToSelect) return;
    
    isAutoSelectedUser.current = !selectedUserId;
    setDataLoadedForAutoSelected(false);
    setSelectedUser(userToSelect);
    // Only update URL immediately if user was selected from URL
    // For auto-selected first user, wait until data loads
    if (selectedUserId) {
      setSelectedUserId(userToSelect.id);
    }
    hasInitializedUser.current = true;
  }, [safeUsers, selectedUserId, setSelectedUserId]);

  // Sync selectedUser when selectedUserId changes from URL
  useEffect(() => {
    if (!selectedUserId) {
      setSelectedUser(undefined);
      return;
    }
    
    const user = safeUsers.find(u => u.id === selectedUserId);
    if (user && user.id !== selectedUser?.id) {
      isAutoSelectedUser.current = false;
      setDataLoadedForAutoSelected(false);
      setSelectedUser(user);
    }
  }, [selectedUserId, safeUsers, selectedUser?.id]);

  // Sync selectedUser with refreshed initialUsers when data is refetched
  useEffect(() => {
    if (!selectedUser?.id) return;
    
    const refreshedUser = initialUsers.find(u => u.id === selectedUser.id);
    if (refreshedUser) {
      setSelectedUser(refreshedUser);
    }
  }, [initialUsers, selectedUser?.id]);

  // Callback to handle when user data (preferences + recommendations) has loaded
  const handleDataLoaded = useCallback(() => {
    if (isAutoSelectedUser.current && selectedUser?.id) {
      setDataLoadedForAutoSelected(true);
      // Update URL after data loads for auto-selected first user
      setSelectedUserId(selectedUser.id);
    }
  }, [selectedUser?.id, setSelectedUserId]);

  const handleUserDeleted = useCallback(() => {
    setSelectedUser(undefined);
    setSelectedUserId("");
  }, [setSelectedUserId]);

  const handleRoleUpdate = useCallback((
    rolesToAdd: string[], 
    rolesToRemove: string[], 
    isSuccess?: boolean, 
    updatedUser?: UserForAdmin
  ) => {
    if (updatedUser && selectedUser) {
      const wasSuperuser = selectedUser.roles.includes("superuser");
      const newRoles = wasSuperuser
        ? Array.from(new Set([...updatedUser.roles, "superuser"]))
        : updatedUser.roles;
    
      setSelectedUser({
        ...selectedUser,
        roles: newRoles
      });
    }
    
    if (isSuccess) {
      // Refresh the page on successful role update to ensure data consistency
      window.location.reload();
    }
  }, [selectedUser]);

  const handleUserSelect = useCallback((user: UserForAdmin) => {
    isAutoSelectedUser.current = false;
    setDataLoadedForAutoSelected(false);
    setSelectedUser(user);
    setSelectedUserId(user.id);
  }, [setSelectedUserId]);

  const handleTabChange = useCallback((value: string) => {
    setActiveTab(value);
  }, [setActiveTab]);

  return (
    <div className="h-[calc(100vh-5rem)] w-full flex flex-col overflow-hidden mt-4">
      <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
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
            affiliateStatus={affiliateStatus}
            setAffiliateStatus={setAffiliateStatus}
          />
        </div>

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <Tabs value={activeTab} onValueChange={handleTabChange} className="flex flex-col h-full">
            <TabsList className="grid w-full grid-cols-3 mb-4 flex-shrink-0">
              <TabsTrigger value="overview" className="text-xs cursor-pointer hover:bg-background">
                Overview & Recommendations
              </TabsTrigger>
              <TabsTrigger value="ollie" className="text-xs cursor-pointer hover:bg-background">
                Ollie
              </TabsTrigger>
              <TabsTrigger value="essay-genie" className="text-xs cursor-pointer hover:bg-background">
                Essay Genie
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-hidden min-h-0">
              <TabsContent
                value="overview"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {activeTab === "overview" && selectedUser?.id && (
                    <OverviewTab
                      key={selectedUser.id}
                      userDetails={selectedUser}
                      onUserDeleted={handleUserDeleted}
                      currentUserRoles={currentUserRoles}
                      onRoleUpdate={handleRoleUpdate}
                      isActive={activeTab === "overview"}
                      onDataLoaded={handleDataLoaded}
                    />
                  )}
                </div>
              </TabsContent>

              <TabsContent
                value="ollie"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {activeTab === "ollie" && selectedUser && (
                    <OllieTab userDetails={selectedUser} />
                  )}
                </div>
              </TabsContent>

              <TabsContent
                value="essay-genie"
                className="h-full m-0 data-[state=active]:flex data-[state=active]:flex-col"
              >
                <div className="flex-1 overflow-auto min-h-0">
                  {activeTab === "essay-genie" && selectedUser && (
                    <EssayGenieTab userDetails={selectedUser} />
                  )}
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
