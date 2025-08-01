"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, CogIcon, CreditCardIcon, MessageCircleQuestion, Settings, User2 } from "lucide-react";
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
  useSidebar,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import { navigationItems, accountItems } from "@/config/nav";
import { parentNavigationItems, parentAccountItems } from "@/config/parent-nav";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { createCustomerPortalSession } from "@/app/actions/stripe-actions";
import toast from "react-hot-toast";
import Loader from "../ui/loader";
import { HelpSupportDialog } from "@/components/help/help-support-button";
import { type LucideIcon } from "lucide-react";
import Image from "next/image";

// Define the type for NavItem props
interface NavItemProps {
  href: string;
  icon: LucideIcon;
  title: string;
}

function NavItem({ href, icon: Icon, title }: NavItemProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();

  const handleClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const isActiveRoute =
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"));

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActiveRoute}>
        <Link href={href} onClick={handleClick}>
          <Icon className="h-4 w-4" />
          <span>{title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function BillingMenuItem() {
  const [isLoading, setIsLoading] = useState(false);
  const { data: session } = useSession();
  const { isMobile, setOpenMobile } = useSidebar();

  const handleManageBilling = async () => {
    if (!session?.user?.scid) {
      toast.error("You don't have an active subscription to manage.");
      return;
    }

    try {
      setIsLoading(true);
      // Close the sidebar on mobile before redirecting
      if (isMobile) {
        setOpenMobile(false);
      }
      // Call the server action to create a portal session and redirect
      await createCustomerPortalSession();
    } catch (error) {
      console.error("Failed to open billing portal:", error);
      toast.error("Failed to open billing portal. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };




  return session?.user.scid ? (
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
  ) : (
    <></>
  );

}

function HelpSupportMenuItem() {
  const [isHelpDialogOpen, setIsHelpDialogOpen] = useState(false);
  const { isMobile, setOpenMobile } = useSidebar();

  const handleHelpClick = () => {
    setIsHelpDialogOpen(true);
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  return (
    <>
      <SidebarMenuItem>
        <SidebarMenuButton onClick={handleHelpClick}>
          <MessageCircleQuestion className="h-4 w-4" />
          <span>Help & Support</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
      <HelpSupportDialog
        open={isHelpDialogOpen}
        onOpenChange={setIsHelpDialogOpen}
      />
    </>
  );
}

export function AppSidebar() {
  const { isMobile, setOpenMobile } = useSidebar();
  const session = useSession();

  const handleLogoutClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  const pathname = usePathname();

  const isPreferencesActive = pathname === "/preferences";
  const isSettingsActive = pathname === "/settings";

  return (
    <Sidebar>
      <SidebarHeader className="border-b p-1 h-16">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          {/* <img src="/logo.svg" alt="Logo" className="h-4/6 p-2 my-auto" /> */}
          <Image
            width={150}
            height={39}
            src={"/qoollege.png"}
            alt="logo"
            className="p-2"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>NAVIGATION</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {session.data?.user.roles.includes("PARENT")
                ? parentNavigationItems.map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                  // activeMatch={(item as any).activeMatch}
                  />
                ))
                : navigationItems.map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                  // activeMatch={(item as any).activeMatch}
                  />
                ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>ACCOUNT</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {session.data?.user.roles.includes("PARENT")
                ? parentAccountItems.map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                  // activeMatch={(item as any).activeMatch}
                  />
                ))
                : accountItems.map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                  // activeMatch={(item as any).activeMatch}
                  />
                ))}

              <SidebarMenuItem>
                <SidebarMenuSubItem className="flex items-center gap-2 px-2 py-2 text-sm w-full rounded hover:bg-main/10">
                  <User2 className="h-4 w-4" />
                  <span>Profile</span>
                </SidebarMenuSubItem>

                <SidebarMenuSub className="pl-3 border-l border-muted">
                  <SidebarMenuSubItem>
                    <Link
                      href="/preferences"
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full rounded ${isPreferencesActive ? "bg-primary text-white" : "hover:bg-muted"
                        }`}
                    >
                      <Settings className="h-4 w-4" />
                      Preferences
                    </Link>
                  </SidebarMenuSubItem>

                  <SidebarMenuSubItem>
                    <Link
                      href="/settings"
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full rounded ${isSettingsActive ? "bg-primary text-white" : "hover:bg-muted"
                        }`}
                    >
                      <CogIcon className="h-4 w-4" />
                      Settings
                    </Link>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>

              <BillingMenuItem />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <HelpSupportMenuItem />
          {/* <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <Link
                  href="/logout"
                  onClick={handleLogoutClick}
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem> */}
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}