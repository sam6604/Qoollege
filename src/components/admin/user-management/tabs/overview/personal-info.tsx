"use client";

import { Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useState } from "react";
import toast from "react-hot-toast";
import { UserForAdmin } from "@/types/user";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updateUserSubscriptionStatus } from "@/lib/actions/user/update-user";
import { useRouter } from "next/navigation";

// Consistent date formatting to avoid hydration errors
const formatDate = (dateString: string | null | undefined): string => {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

interface PersonalInfoProps {
  userDetails: UserForAdmin;
}

export default function PersonalInfo({ userDetails }: PersonalInfoProps) {
  const router = useRouter();
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopy = (text: string, type: "email" | "id") => {
    navigator.clipboard.writeText(text);
    if (type === "email") {
      setCopiedEmail(true);
      toast.success("Email copied to clipboard");
      setTimeout(() => setCopiedEmail(false), 2000);
    } else {
      setCopiedId(true);
      toast.success("User ID copied to clipboard");
      setTimeout(() => setCopiedId(false), 2000);
    }
  };
  const subscriptionStatus = userDetails?.stripeSubscriptionStatus ?? "inactive";

  const STATUS_COLORS = {
  active: "bg-green-100 text-green-700",
  canceled: "bg-red-100 text-red-700",
  inactive: "bg-gray-100 text-gray-700",
} as const;
const triggerColor = STATUS_COLORS[subscriptionStatus as keyof typeof STATUS_COLORS] ?? "bg-gray-100 text-gray-700";
  const handleSubscriptionChange = async (value: string) => {
    const VALID_STATUSES = ['active', 'canceled', 'inactive'];
    if (!VALID_STATUSES.includes(value)) {
      toast.error("Invalid subscription status");
      return;
    }
    const response = await updateUserSubscriptionStatus(value, userDetails?.id);
    if (response?.success) {
      toast.success("Subscription status updated successfully");
      router.refresh();
    } else {
      toast.error("Failed to update subscription status");
    }
  };

  return (
    <Card className="shadow-sm border h-fit">
      <CardContent className="p-4">
        <div className="space-y-2">
          {/* User ID first */}
          <div className="flex items-start justify-between group border-b pb-2 mb-3">
            <span className="text-xs font-medium text-gray-600">
              User ID:
            </span>
            <div className="flex items-center gap-1">
              <span className="text-xs text-gray-900 font-mono break-all">
                {userDetails?.id || "N/A"}
              </span>
              {userDetails?.id && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleCopy(userDetails.id, "id")}
                >
                  {copiedId ? (
                    <Check className="h-3 w-3 text-green-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Name:
            </span>
            <span className="text-xs text-gray-900 text-left">
              {userDetails?.firstName} {userDetails?.lastName}
            </span>
          </div>

          <div className="flex items-start justify-between group">
            <span className="text-xs font-medium text-gray-600">
              Email:
            </span>
            <div className="flex items-center gap-1 text-left">
              <span className="text-xs text-gray-900 break-all">
                {userDetails?.email || "N/A"}
              </span>
              {userDetails?.email && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() =>
                    handleCopy(userDetails.email, "email")
                  }
                >
                  {copiedEmail ? (
                    <Check className="h-3 w-3 text-green-500" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Gender:
            </span>
            <span className="text-xs text-gray-900 text-left capitalize">
              {userDetails?.gender || "N/A"}
            </span>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Date of Birth:
            </span>
            <span className="text-xs text-gray-900 text-left">
              {formatDate(userDetails?.dateOfBirth)}
            </span>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Phone:
            </span>
            <span className="text-xs text-gray-900 text-left">
              {userDetails?.phoneNumber || "N/A"}
            </span>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Parent Email:
            </span>
            <span className="text-xs text-gray-900 text-left break-all">
              {userDetails?.parentEmail || "N/A"}
            </span>
          </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Current Grade:
            </span>
            <span className="text-xs text-gray-900 text-left">
              {userDetails?.currentGrade
                ? `Grade ${userDetails.currentGrade}`
                : "N/A"}
            </span>
          </div>

            <div className="flex items-start justify-between">
              <span className="text-xs font-medium text-gray-600">
                Subscription:
              </span>
             <Select
              value={subscriptionStatus}

              onValueChange={handleSubscriptionChange}
              > 
              <SelectTrigger className={`text-xs px-2 w-auto h-5 ${triggerColor}`}>
                <SelectValue className={`text-xs`} placeholder="Select Subscription" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active" className={`text-xs`}>Active</SelectItem>
                <SelectItem value="canceled" className={`text-xs`}>Canceled</SelectItem>
                <SelectItem value="inactive" className={`text-xs`}>Inactive</SelectItem>
              </SelectContent>
              </Select>


            </div>

          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Account Status:
            </span>
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                userDetails?.isActive
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {userDetails?.isActive ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-gray-600">
              Affiliate:
            </span>
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                userDetails?.isAffiliate
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {userDetails?.isAffiliate ? "Yes" : "No"}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

