"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { fetchWithAuth } from "@/lib/api"; // Ensure this is the correct import for your fetch function
import toast from "react-hot-toast";

export default function AccountSettingsPage() {
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleUpdatePassword = async () => {
    setSuccess("");

    if (!oldPassword || !newPassword || !confirmPassword) {
      toast.error("All fields are required.");
      return;
    }

    if (newPassword.trim() === oldPassword.trim()) {
      toast.error("New password cannot be same as old password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    try {
      setLoading(true);
      const requestBody = {
        current_password: oldPassword,
        new_password: newPassword,
      };
    
      const response = await fetchWithAuth(
        process.env.NEXT_PUBLIC_API_URL + "/api/v1/users/me/password",
        {
          method: "PATCH",
          body: JSON.stringify(requestBody),
        }
      );
    
      console.log("Response Status:", response.status);
    
      const responseData = await response.json();
      console.log("Response Data:", responseData);
    
      if (response.ok) {
        toast.success(responseData.message || "Password updated successfully!");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        // Handle specific status codes with user-friendly messages
        switch (response.status) {
          case 400:
            toast.error("Invalid password format. Please check your input and try again.");
            break;
          case 401:
            toast.error("Current password is incorrect. Please try again.");
            break;
          case 403:
            toast.error("You don't have permission to change this password.");
            break;
          case 404:
            toast.error("User account not found. Please sign in again or contact support.");
            break;
          case 422:
            const errorDetails =
              responseData.detail?.map((err: any) => err.msg).join(", ") ||
              "Invalid request data.";
            throw new Error(errorDetails);
          case 429:
            toast.error("Too many password change attempts. Please wait before trying again.");
            break;
          case 500:
            toast.error("Server error occurred. Please try again later.");
            break;
          default:
            toast.error(
              responseData.message || "Failed to update password. Please try again."
            );
        }
      }
    } catch (err) {
      console.error("Error:", err);
    
      // Handle network errors
      if (err instanceof TypeError && err.message.includes("fetch")) {
        toast.error("Connection problem. Please check your internet and try again.");
        return;
      }
    
      if (err instanceof Error) {
        toast.error(err.message);
      } else {
        toast.error("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };
  const isFormValid =
    oldPassword.trim() !== "" &&
    newPassword.trim() !== "" &&
    confirmPassword.trim() !== "";

  const handleCancel = () => {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  return (
    <div className="w-full max-w-8xl mx-auto p-4 space-y-8">
      {/* Email Section */}
      {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Email</h2>
          <p className="text-sm text-muted-foreground">Account email</p>
        </div>

        <div className="space-y-2">
          <Input
            id="new-email"
            type="email"
            value={session?.user?.email || ""}
            className="mt-3 w-full bg-gray-50 text-gray-500"
            readOnly
          />
        </div>
      </div> */}

      {/* Password Section */}
      <div className="space-y-6">
        {/* <h2 className="text-xl font-semibold">Password</h2> */}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          <div className="space-y-2">
            <h3 className="text-lg font-medium">Password</h3>
            <p className="text-sm text-muted-foreground">
              For changing your current password.
            </p>
            {/* <Link
              href="#"
              className="text-sm text-blue-600 hover:text-blue-800 hover:underline"
            >
              Forgot Password?
            </Link> */}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="old-password">Current Password <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Input
                  id="old-password"
                  type={showOldPassword ? "text" : "password"}
                  placeholder="Enter Old Password"
                  className="w-full bg-gray-50 pr-10"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowOldPassword(!showOldPassword)}
                >
                  {showOldPassword ? (
                    <EyeOffIcon className="h-4 w-4 text-gray-500" />
                  ) : (
                    <EyeIcon className="h-4 w-4 text-gray-500" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="new-password">New Password <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Enter New Password"
                  className="w-full bg-gray-50 pr-10"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                >
                  {showNewPassword ? (
                    <EyeOffIcon className="h-4 w-4 text-gray-500" />
                  ) : (
                    <EyeIcon className="h-4 w-4 text-gray-500" />
                  )}
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Minimum 8 characters, Password must contain uppercase, special
                characters & numbers.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password <span className="text-red-500">*</span></Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm New Password"
                  className="w-full bg-gray-50 pr-10"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? (
                    <EyeOffIcon className="h-4 w-4 text-gray-500" />
                  ) : (
                    <EyeIcon className="h-4 w-4 text-gray-500" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {error && <p className="text-red-500">{error}</p>}
        {success && <p className="text-green-500">{success}</p>}

        <div className="mt-6 flex justify-end gap-4">
          <Button className="rounded-full" variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            disabled={!isFormValid}
            className={
              !isFormValid ? "bg-gray-300 text-gray-500 cursor-not-allowed rounded-full" : "rounded-full"
            }
            onClick={handleUpdatePassword}
          >
            Update
          </Button>
        </div>
      </div>
    </div>
  );
}
