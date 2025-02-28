"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { EyeIcon, EyeOffIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
// import { useSession } from "next-auth/react"

export default function AccountSettingsPage() {
  const [showOldPassword, setShowOldPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  // const { data: session } = useSession()

  return (
    <div className="w-full max-w-8xl mx-auto p-4 space-y-8">
      {/* Email Section */}
      {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
        <div className="space-y-2">
        <h2 className="text-xl font-semibold">
            Email
          </h2>
          <p className="text-sm text-muted-foreground">You can update your email here</p>
          <Link href="#" className="text-sm text-blue-600 hover:text-blue-800 hover:underline">
            Forgot Email?
          </Link>
        </div>

        <div className="space-y-2">
          <h4 className=" font-semibold">
            Email
          </h4>
          <Input id="new-email" type="email" placeholder={session?.user?.email} className="w-full bg-gray-50" />
        </div>
      </div> */}

      {/* Password Section */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Password</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          <div className="space-y-2">
            <h3 className="text-base font-medium">Create a new password</h3>
            <p className="text-sm text-muted-foreground">password requirements here</p>
            <Link href="#" className="text-sm text-blue-600 hover:text-blue-800 hover:underline">
              Forgot Password?
            </Link>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="old-password">Old Password</Label>
              <div className="relative">
                <Input
                  id="old-password"
                  type={showOldPassword ? "text" : "password"}
                  placeholder="Enter Old Password"
                  className="w-full bg-gray-50 pr-10"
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
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Enter New Password"
                  className="w-full bg-gray-50 pr-10"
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
                Minimum 8 characters, Password must contain uppercase, special characters & numbers.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Enter New Password"
                  className="w-full bg-gray-50 pr-10"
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

        <div className="mt-6 flex justify-end gap-4">
        <Button variant="outline">Cancel</Button>
        <Button>Update</Button>
      </div>
      </div>
    </div>
  )
}

