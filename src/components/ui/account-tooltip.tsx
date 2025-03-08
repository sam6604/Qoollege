"use client";

import React, { type ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Session } from "next-auth";

export default function AccountTooltip({
  user,
  children,
}: {
  user: Session["user"];
  children: ReactElement;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 bg-transparent">
          <Avatar className="h-8 w-8">
            {user.image && (
              <AvatarImage
                src={user.image}
                alt={`${user.firstName} ${user.lastName}`}
              />
            )}
            <AvatarFallback>
              {user?.firstName?.charAt(0) + user?.lastName?.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden sm:inline">
            {user.firstName} {user.lastName}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}
