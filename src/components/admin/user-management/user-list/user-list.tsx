"use client";

import { GraduationCap, Bot, PenTool } from "lucide-react";
import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UserListItem from "./user-list-item";
import { UserForAdmin } from "@/types/user";
import { USER_TYPES, PAYMENT_STATUSES, AFFILIATE_STATUSES, UserType, PaymentStatus, AffiliateStatus } from "@/types/admin/user-management";

interface UserListProps {
  users: UserForAdmin[];
  totalCount: number;
  selectedUser?: UserForAdmin;
  searchInput: string;
  setSearchInput: (value: string) => void;
  currentPage: number;
  setCurrentPage: (page: number) => void;
  pageSize: number;
  setPageSize: (size: number) => void;
  onUserSelect: (user: UserForAdmin) => void;
  onUserDeleted: () => void;
  effectiveSearchTerm: string;
  userType: UserType;
  setUserType: (value: UserType) => void;
  paymentStatus: PaymentStatus;
  setPaymentStatus: (value: PaymentStatus) => void;
  affiliateStatus: AffiliateStatus;
  setAffiliateStatus: (value: AffiliateStatus) => void;
}

export default function UserList({
  users,
  totalCount,
  selectedUser,
  searchInput,
  setSearchInput,
  currentPage,
  setCurrentPage,
  pageSize,
  setPageSize,
  onUserSelect,
  onUserDeleted,
  effectiveSearchTerm,
  userType,
  setUserType,
  paymentStatus,
  setPaymentStatus,
  affiliateStatus,
  setAffiliateStatus,
}: UserListProps) {
  
  const [isSearching, setIsSearching] = useState(false);

  // Simulate search loading state
  useEffect(() => {
    // If fewer than 2 chars → no search, no searching indicator
    if (effectiveSearchTerm.length < 2) {
      setIsSearching(false);
      return;
    }
  
    // Show searching while debounce is running
    if (searchInput !== effectiveSearchTerm) {
      setIsSearching(true);
      return;
    }
  
    // When debounce finishes AND searchInput is equal to effectiveSearchTerm → stop searching
    setIsSearching(false);
  }, [searchInput, effectiveSearchTerm]);

  const totalPages = Math.ceil(totalCount / pageSize);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (value.length > 0 && searchInput.length === 0) {
      setCurrentPage(1);
    }
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const handlePageSizeChange = (newPageSize: string) => {
    const size = Number(newPageSize);
    setPageSize(size);
  };

  return (
    <>
      {/* Header - fixed at top */}
      <div className="flex-shrink-0 p-3 border-b bg-gray-50 rounded-t-lg">
        <div className="space-y-2 mb-3">
          {/* Filters in a grid layout */}
          <div className="grid grid-cols-2 gap-2">
            {/* user type dropdown */}
            <div className="flex flex-col gap-1">
              <label htmlFor="user-type" className="text-xs font-medium text-gray-500">
                Type
              </label>
              <Select value={userType} onValueChange={(value) => setUserType(value as UserType)} aria-label="User Type">
                <SelectTrigger id="user-type" className="h-8 text-xs py-1">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={USER_TYPES.ALL} className="text-xs">All</SelectItem>
                  <SelectItem value={USER_TYPES.STUDENT} className="text-xs">Student</SelectItem>
                  <SelectItem value={USER_TYPES.STAFF} className="text-xs">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {/* payment status dropdown */}
            <div className="flex flex-col gap-1">
              <label htmlFor="payment-status" className="text-xs font-medium text-gray-500">
                Payment
              </label>
              <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as PaymentStatus)} aria-label="Payment Status">
                <SelectTrigger id="payment-status" className="h-8 text-xs py-1">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={PAYMENT_STATUSES.ALL} className="text-xs">All</SelectItem>
                  <SelectItem value={PAYMENT_STATUSES.PAID} className="text-xs">Paid</SelectItem>
                  <SelectItem value={PAYMENT_STATUSES.UNPAID} className="text-xs">Unpaid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {/* affiliate status dropdown - full width */}
          <div className="flex flex-col gap-1">
            <label htmlFor="affiliate-status" className="text-xs font-medium text-gray-500">
              Affiliate
            </label>
            <Select value={affiliateStatus} onValueChange={(value) => setAffiliateStatus(value as AffiliateStatus)} aria-label="Affiliate Status">
              <SelectTrigger id="affiliate-status" className="h-8 text-xs py-1">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={AFFILIATE_STATUSES.ALL} className="text-xs">All</SelectItem>
                <SelectItem value={AFFILIATE_STATUSES.AFFILIATE} className="text-xs">Affiliate</SelectItem>
                <SelectItem value={AFFILIATE_STATUSES.NON_AFFILIATE} className="text-xs">Non-Affiliate</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="relative mb-2">
          <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-3.5 w-3.5" />
          <Input
            placeholder="Search (min 2 chars)..."
            className="pl-7 h-8 text-xs"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        {/* Search status */}
        {searchInput.length > 0 && searchInput.length < 2 && (
          <p className="text-xs text-amber-600 mb-1.5">
            Min 2 chars
          </p>
        )}
        {isSearching && (
          <p className="text-xs text-gray-500 mb-1.5 flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            Searching...
          </p>
        )}
      
        {/* Pagination */}
        <div className="flex items-center justify-between text-xs mt-2">
        <span className="text-xs font-medium text-gray-500">Total: {totalCount}</span>
       
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              ‹
            </Button>
            <span className="font-mono text-xs px-2">
              {currentPage}/{totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
            >
              ›
            </Button>
          </div>

          <Select value={pageSize.toString()} onValueChange={handlePageSizeChange}>
            <SelectTrigger className="h-6 w-16 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="25" >25</SelectItem>
              <SelectItem value="50">50</SelectItem>
              <SelectItem value="100">100</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Student list - scrollable */}
      <div className="flex-1 overflow-auto min-h-0">
        <div className="p-2 space-y-1">
          {users.length === 0 ? (
            <div className="flex justify-center items-center h-64">
              <span className="text-sm text-gray-500">No users found</span>
            </div>
          ) : (
            users.map((user) => (
              <UserListItem
                key={user.id}
                user={user}
                isSelected={selectedUser?.id === user.id}
                onSelect={() => onUserSelect(user)}
              />
            ))
          )}
        </div>
      </div>
    </>
  );
}
