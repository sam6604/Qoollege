"use client";

import { GraduationCap, Bot, PenTool } from "lucide-react";
import { useState, useEffect } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import UserListItem from "./user-list-item";
import { UserForAdmin } from "@/types/user";
import { USER_TYPES, PAYMENT_STATUSES, UserType, PaymentStatus } from "@/types/admin/user-management";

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
}: UserListProps) {
  const [isSearching, setIsSearching] = useState(false);

  // Simulate search loading state
  useEffect(() => {
    if (searchInput !== effectiveSearchTerm && searchInput.length >= 2) {
      setIsSearching(true);
      const timer = setTimeout(() => setIsSearching(false), 300);
      return () => clearTimeout(timer);
    }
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
    setCurrentPage(1);
  };

  return (
    <>
      {/* Header - fixed at top */}
      <div className="flex-shrink-0 p-4 border-b bg-gray-50 rounded-t-lg">
      <div className="flex items-start gap-4 mb-3">
          {/* user type dropdown */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="user-type" className="text-xs font-medium text-gray-500">
              <span>User Type</span>
            <Select value={userType} onValueChange={(value) => setUserType(value as UserType)} aria-label="User Type" >
              <SelectTrigger id="user-type" className="h-auto min-h-9 w-auto min-w-[120px] text-xs py-1.5 text-gray-700">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={USER_TYPES.ALL} className="text-xs">All</SelectItem>
                <SelectItem value={USER_TYPES.STUDENT} className="text-xs">Student</SelectItem>
                <SelectItem value={USER_TYPES.STAFF} className="text-xs">Staff</SelectItem>
              </SelectContent>
            </Select>
            </label>
          </div>
          {/* payment status dropdown */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="payment-status" className="text-xs font-medium text-gray-500">
              <span>Payment Status</span>
            <Select value={paymentStatus} onValueChange={(value) => setPaymentStatus(value as PaymentStatus)} aria-label="Payment Status">
              <SelectTrigger id="payment-status" className="h-auto min-h-9 w-auto min-w-[120px] text-xs py-1.5 text-gray-700">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PAYMENT_STATUSES.ALL} className="text-xs">All</SelectItem>
                <SelectItem value={PAYMENT_STATUSES.PAID} className="text-xs">Paid</SelectItem>
                <SelectItem value={PAYMENT_STATUSES.UNPAID} className="text-xs">Unpaid</SelectItem>
              </SelectContent>
            </Select>
            </label>
          </div>
        </div>
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
          <Input
            placeholder="Search name, email, or ID (min 2 chars)..."
            className="pl-8 text-xs"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>

        {/* Search status */}
        {searchInput.length > 0 && searchInput.length < 2 && (
          <p className="text-xs text-amber-600 mb-2">
            Enter at least 2 characters to search
          </p>
        )}
        {isSearching && (
          <p className="text-xs text-gray-500 mb-2 flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" />
            Searching...
          </p>
        )}

        {/* Stats legend */}
        <div className="text-xs text-gray-400 mb-3">
          <div className="flex items-center gap-3 justify-center">
            <div className="flex items-center gap-1">
            <GraduationCap className="h-3 w-3 text-blue-500" />
              <span>Reco</span>
            </div>
            <div className="flex items-center gap-1">
            <Bot className="h-3 w-3 text-green-500" />
              <span>Ollie</span>
            </div>
            <div className="flex items-center gap-1">
            <PenTool className="h-3 w-3 text-purple-500" />
              <span>Essay</span>
            </div>
          </div>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs">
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