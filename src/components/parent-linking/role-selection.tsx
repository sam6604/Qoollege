"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GraduationCap, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { fetchWithAuth } from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Badge } from "@/components/ui/badge";

export default function RoleSelection() {
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const router = useRouter();
  const { data: session, update, status } = useSession();
  const [isLoading, setIsLoading] = useState(false);

  // Show loading state while session is being hydrated
  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-lg mx-auto">
          <Card>
            <CardContent className="p-8">
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
              <p className="text-center text-muted-foreground mt-4">
                Loading...
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Handle unauthenticated state (shouldn't happen due to server-side check, but good safety net)
  // if (status === "unauthenticated") {
  //   router.push("/sign-in");
  //   return null;
  // }

  const roles = [
    {
      id: "STUDENT",
      title: "Student",
      description: "I'm planning my college journey",
      icon: GraduationCap,
    },
    {
      id: "PARENT",
      title: "Parent",
      description: "I'm helping my child with college",
      icon: Users,
      disabled: true,
    },
  ];

  const handleRoleSelect = (roleId: string) => {
    setSelectedRole(roleId);
  };

  const handleContinue = async () => {
    if (!selectedRole) {
      toast.error("Please select a role");
      return;
    }

    // Prevent continuing with disabled roles (defense-in-depth)
    if (selectedRole === "PARENT") {
      toast.error("Parent role is coming soon");
      return;
    }

    // Ensure we have a valid authenticated session
    // if (status !== "authenticated" || !session?.user?.sub) {
    //   toast.error("Session expired. Please sign in again.");
    //   router.push("/sign-in");
    //   return;
    // }

    setIsLoading(true);

    try {
      const response = await fetchWithAuth(
        `${process.env.NEXT_PUBLIC_API_URL}/api/v1/users/user/role-selection`,
        {
          method: "POST",
          body: JSON.stringify({ role: selectedRole }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.detail || "Failed to assign role");
        return;
      }

      // Update the session with the new role
      await update({
        roles: [...(session?.user.roles || []), selectedRole],
      });
      // if (selectedRole === "PARENT") {
      //   router.push("/");
      // } else {
      //   router.push("/onboarding");
      // }
      router.push("/");
    } catch (error) {
      console.error("Role assignment error:", error);
      toast.error("Failed to assign role");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-lg mx-auto">
        {/* Main Card */}
        <Card>
          <CardHeader className="space-y-6 text-center pb-6">
            <Logo />
            <div>
              <CardTitle className="text-2xl font-semibold mb-2">
                Tell us how you'll be using Qoollege
              </CardTitle>
              {/* <p className="text-sm text-muted-foreground"></p> */}
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Role Options */}
            <div className="space-y-3">
              {roles.map((role) => {
                const Icon = role.icon;
                const isSelected = selectedRole === role.id;
                const isDisabled = Boolean((role as any).disabled);

                return (
                  <Card
                    key={role.id}
                    className={`relative cursor-pointer transition-all duration-200 hover:shadow-md ${
                      isSelected
                        ? "border-primary shadow-lg ring-2 ring-primary/20 bg-primary/5"
                        : isDisabled
                          ? "border-border opacity-60 cursor-not-allowed"
                          : "border-border hover:border-border/80 hover:bg-muted/50"
                    }`}
                    onClick={() => {
                      if (isDisabled) return;
                      handleRoleSelect(role.id);
                    }}
                    aria-disabled={isDisabled}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <div
                          className={`p-3 rounded-full ${
                            isSelected ? "bg-primary/10" : "bg-muted"
                          }`}
                        >
                          <Icon
                            className={`w-6 h-6 ${
                              isSelected
                                ? "text-primary"
                                : "text-muted-foreground"
                            }`}
                          />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-medium text-foreground">
                              {role.title}
                            </h3>
                            {isDisabled && (
                              <Badge variant="secondary">Coming soon</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {role.description}
                          </p>
                        </div>
                        <div
                          className={`w-4 h-4 rounded-full border-2 ${
                            isSelected
                              ? "bg-primary border-primary"
                              : "border-border"
                          }`}
                        >
                          {isSelected && (
                            <div className="w-full h-full rounded-full bg-primary-foreground scale-50" />
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Continue Button */}
            <Button
              onClick={handleContinue}
              disabled={!selectedRole || isLoading}
              size="lg"
              className="w-full mt-6"
            >
              {isLoading ? "Setting up..." : "Continue"}
            </Button>

            {/* Footer Links */}
            <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground pt-4">
              <Link
                href={process.env.NEXT_PUBLIC_MARKETING_URL + "/privacy-policy"}
                className="hover:text-foreground transition-colors"
              >
                Privacy Policy
              </Link>
              <Link
                href={
                  process.env.NEXT_PUBLIC_MARKETING_URL + "/terms-conditions"
                }
                className="hover:text-foreground transition-colors"
              >
                Terms & Conditions
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
