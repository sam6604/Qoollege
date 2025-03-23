"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCardIcon, LogOut } from "lucide-react";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import { navigationItems, accountItems } from "@/config/nav";
import { useSession } from "next-auth/react";

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="border-b p-1 h-16">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          <img src="/logo.svg" alt="Logo" className="h-auto w-28" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>NAVIGATION</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navigationItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={pathname === item.href}>
                    <Link href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>ACCOUNT</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {accountItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={pathname === item.href}>
                    <Link href={item.href}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <BillingMenuItem />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {/* <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/logout">
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter> */}
    </Sidebar>
  );
}

import { useState } from "react";

import { createCustomerPortalSession } from "@/app/actions/stripe-actions";

import toast from "react-hot-toast";
import Loader from "../ui/loader";

function BillingMenuItem() {
  const [isLoading, setIsLoading] = useState(false);
  const { data: session } = useSession();

  const handleManageBilling = async () => {
    if (!session?.user?.scid) {
      toast.error("You don't have an active subscription to manage.");
      return;
    }

    try {
      setIsLoading(true);
      // Call the server action to create a portal session and redirect
      await createCustomerPortalSession();
    } catch (error) {
      console.error("Failed to open billing portal:", error);
      toast.error("Failed to open billing portal. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={handleManageBilling}
        disabled={isLoading || !session?.user?.scid}
      >
        {isLoading ? (
          <Loader className="h-4 w-4 animate-spin" />
        ) : (
          <CreditCardIcon className="h-4 w-4" />
        )}
        <span>Billing</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
