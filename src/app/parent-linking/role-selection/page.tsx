"use client";

import RoleSelection from "@/components/parent-linking/role-selection";
import { redirect } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/app/(auth)/actions/auth-actions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import posthog from "posthog-js";
import { Button } from "@/components/ui/button";
import { useSession } from "next-auth/react";
import { Logo } from "@/components/logo";

export default function RoleSelectionPage() {
  const session = useSession();

  const user = session.data?.user;

  if (session.status === "unauthenticated") {
    redirect("/sign-in");
  }

  return (
    <div className="min-h-screen w-full bg-muted/50">
      {/* Header */}
      <header className="fixed top-0 w-full h-16 bg-white  border-b flex items-center justify-between px-6 z-50">
        <div className="flex items-center gap-4">
          <Logo />
        </div>
        <div className="flex items-center gap-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-8 w-8 rounded-full"
              >
                <Avatar className="h-8 w-8">
                  {user?.image && (
                    <AvatarImage src={user.image} alt={user.name ?? "User"} />
                  )}
                  <AvatarFallback>
                    {(user?.firstName?.charAt(0) ?? "") +
                      (user?.lastName?.charAt(0) ?? "")}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">
                    {user?.name}
                  </p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer" asChild>
                <form action={logout} className="w-full">
                  <button
                    onClick={() => posthog.reset(true)}
                    type="submit"
                    className="w-full text-left"
                  >
                    Log out
                  </button>
                </form>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <main className="pt-10 w-full flex justify-center items-center bg-secondary">
        <div className=" w-full px-4">
          <RoleSelection />
        </div>
      </main>
    </div>
  );
}
