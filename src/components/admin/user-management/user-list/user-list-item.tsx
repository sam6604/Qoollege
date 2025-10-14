"use client";

import { GraduationCap, Bot, PenTool } from "lucide-react";

interface UserWithCounts {
  id: string;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string;
  createdAt: string;
  submittedAt: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  phoneNumber: string | null;
  parentEmail: string | null;
  currentGrade: number | null;
  stripeSubscriptionStatus: string | null;
  isActive: boolean;
  recommendationsCount: number;
  ollieConversationsCount: number;
  essaySubmissionsCount: number;
  roles: string[];
}

interface UserListItemProps {
  user: UserWithCounts;
  isSelected: boolean;
  onSelect: () => void;
}

// Consistent date formatting to avoid hydration errors
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const year = date.getFullYear().toString().slice(-2);
  return `${day}/${month}/${year}`;
};

export default function UserListItem({
  user,
  isSelected,
  onSelect,
}: UserListItemProps) {
  const formattedDate = formatDate(user.createdAt);

  const displayName = user.name || 
    (user.firstName && user.lastName 
      ? `${user.firstName} ${user.lastName}` 
      : user.email);

  return (
    <div
      onClick={onSelect}
      className={`p-3 rounded-md cursor-pointer transition-all duration-200 hover:bg-gray-50 border ${
        isSelected
          ? "bg-blue-50 border-blue-200 shadow-sm"
          : "border-transparent hover:border-gray-200"
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-gray-900 truncate">
              {displayName}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {user.email}
            </p>
          </div>
          <span className="text-xs text-gray-400 ml-2 flex-shrink-0">
            {formattedDate}
          </span>
        </div>
        

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <GraduationCap className="h-3 w-3 text-blue-500" />
            <span className="text-xs text-gray-600">
              {user.recommendationsCount}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Bot className="h-3 w-3 text-green-500" />
            <span className="text-xs text-gray-600">
              {user.ollieConversationsCount}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <PenTool className="h-3 w-3 text-purple-500" />
            <span className="text-xs text-gray-600">
              {user.essaySubmissionsCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
