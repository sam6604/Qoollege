"use client";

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
import { Logo } from "@/components/logo";
import { userRoles, user } from "@/db/schema";

interface RoleSelectionHeaderProps {
  user: typeof user.$inferSelect;
  roles: (typeof userRoles.$inferSelect)[];
}

export default function RoleSelectionHeader({
  user,
  roles,
}: RoleSelectionHeaderProps) {
  return (
    <header className="fixed top-0 w-full h-16 bg-background border-b border-border flex items-center justify-between px-6 z-50">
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
                <p className="text-sm font-medium leading-none">{user?.name}</p>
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
  );
}
