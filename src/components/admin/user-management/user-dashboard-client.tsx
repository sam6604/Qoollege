"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebounce } from "@/hooks/use-debounce";
import UserList from "./user-list/user-list";
import OverviewTab from "./tabs/overview-tab";
import OllieTab from "./tabs/ollie-tab";
import EssayGenieTab from "./tabs/essay-genie-tab";

interface UserWithCounts {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  createdAt: string;
  submittedAt: string | null;
  recommendationsCount: number;
  ollieConversationsCount: number;
  essaySubmissionsCount: number;
}

interface UserDashboardClientProps {
  initialUsers: UserWithCounts[];
  totalCount: number;
}

export default function UserDashboardClient({
  initialUsers,
  totalCount,
}: UserDashboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Initialize state from URL parameters
  const [selectedUser, setSelectedUser] = useState<UserWithCounts | undefined>(
    initialUsers[0]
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

  // Debounce search input with 500ms delay
  const debouncedSearchTerm = useDebounce(searchInput, 500);

  // Function to update URL parameters
  const updateUrlParams = (params: {
    search?: string;
    page?: number;
    pageSize?: number;
    tab?: string;
  }) => {
    const newSearchParams = new URLSearchParams(searchParams.toString());

    if (params.search !== undefined) {
      if (params.search.trim()) {
        newSearchParams.set("search", params.search);
      } else {
        newSearchParams.delete("search");
      }
    }

    if (params.page !== undefined) {
      if (params.page > 1) {
        newSearchParams.set("page", params.page.toString());
      } else {
        newSearchParams.delete("page");
      }
    }

    if (params.pageSize !== undefined) {
      if (params.pageSize !== 50) {
        newSearchParams.set("pageSize", params.pageSize.toString());
      } else {
        newSearchParams.delete("pageSize");
      }
    }

    if (params.tab !== undefined) {
      if (params.tab !== "overview") {
        newSearchParams.set("tab", params.tab);
      } else {
        newSearchParams.delete("tab");
      }
    }

    const newUrl = `${window.location.pathname}?${newSearchParams.toString()}`;
    router.replace(newUrl, { scroll: false });
  };

  // Only include search term in query if it's at least 2 characters
  const effectiveSearchTerm =
    debouncedSearchTerm.trim().length >= 2 ? debouncedSearchTerm : "";

  // Update URL when debounced search term changes
  useEffect(() => {
    const currentUrlSearch = searchParams.get("search") || "";
    if (debouncedSearchTerm !== currentUrlSearch) {
      updateUrlParams({ search: debouncedSearchTerm, page: 1 });
    }
  }, [debouncedSearchTerm]);

  // Sync state with URL parameters when URL changes
  useEffect(() => {
    const urlSearch = searchParams.get("search") || "";
    const urlPage = parseInt(searchParams.get("page") || "1");
    const urlPageSize = parseInt(searchParams.get("pageSize") || "50");
    const urlTab = searchParams.get("tab") || "overview";

    if (urlSearch !== searchInput) setSearchInput(urlSearch);
    if (urlPage !== currentPage) setCurrentPage(urlPage);
    if (urlPageSize !== pageSize) setPageSize(urlPageSize);
    if (urlTab !== activeTab) setActiveTab(urlTab);
  }, [searchParams]);

  const handleUserDeleted = () => {
    // Clear the selected user if it was the deleted user
    setSelectedUser(undefined);
  };

  const handleUserSelect = (user: UserWithCounts) => {
    setSelectedUser(user);
  };

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    updateUrlParams({ tab: value });
  };

  return (
    <div className="h-[calc(100vh-5rem)] w-full flex flex-col overflow-hidden mt-4">
      {/* Main content container */}
      <div className="flex-1 flex overflow-hidden py-4 gap-4 min-h-0">
        {/* Left side - Student list (320px width) */}
        <div className="w-80 flex flex-col bg-white rounded-lg border shadow-sm min-h-0">
          <UserList
            users={initialUsers}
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
