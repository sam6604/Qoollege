"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  CogIcon,
  CreditCardIcon,
  MessageCircleQuestion,
  Settings,
  User2,
} from "lucide-react";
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
import { Crown, Sparkles, MessageSquare, Target, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";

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

function UpgradePrompt() {
  const { isMobile, setOpenMobile } = useSidebar();

  const handleUpgradeClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
    // TODO: Add upgrade logic here
    window.open("/pricing", "_blank");
  };

  const features = [
    { icon: Sparkles, text: "Curated Recommendations" },
    { icon: MessageSquare, text: "Unlimited Ollie Chat" },
    { icon: Target, text: "SAT Coach" },
    { icon: PenTool, text: "Essay Genie" },
  ];

  return (
    <div className="p-1  rounded-xl bg-gradient-to-br from-blue-50 to-teal-100 border border-blue-200 relative overflow-hidden group hover:shadow-lg transition-all duration-300">
      {/* Animated glow effect */}
      <div className="absolute -inset-0.5 bg-gradient-to-r from-blue-400 to-teal-600 rounded-xl opacity-75 group-hover:opacity-100 animate-pulse"></div>
      <div className="relative bg-white rounded-lg p-4">
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <Crown className="h-5 w-5 text-yellow-500" />
          <h3 className="font-bold text-gray-900">Unlock Premium</h3>
        </div>

        {/* Features list */}
        <div className="space-y-2 mb-4">
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2 text-sm text-gray-700"
            >
              <feature.icon className="h-3.5 w-3.5 text-blue-600" />
              <span>{feature.text}</span>
            </div>
          ))}
        </div>

        {/* CTA Button */}
        <Button
          onClick={handleUpgradeClick}
          className="w-full bg-gradient-to-r from-blue-500 to-main-600 hover:from-primary-700 hover:to-main text-white font-semibold py-2 px-4 rounded-lg transition-all duration-200 transform hover:scale-[1.02] shadow-md hover:shadow-lg"
        >
          ✨ Upgrade Now
        </Button>

        {/* Fun copy */}
        <p className="text-xs text-gray-500 text-center mt-2">
          Join hundreds of students crushing their college dreams! 🚀
        </p>
      </div>
    </div>
  );
}

interface AppSidebarProps {
  subscriptionActive?: boolean;
}

export function AppSidebar({ subscriptionActive = true }: AppSidebarProps) {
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
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full rounded ${
                        isPreferencesActive
                          ? "bg-primary text-white"
                          : "hover:bg-muted"
                      }`}
                    >
                      <Settings className="h-4 w-4" />
                      Preferences
                    </Link>
                  </SidebarMenuSubItem>

                  <SidebarMenuSubItem>
                    <Link
                      href="/settings"
                      className={`flex items-center gap-2 px-4 py-2 text-sm w-full rounded ${
                        isSettingsActive
                          ? "bg-primary text-white"
                          : "hover:bg-muted"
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
          {!subscriptionActive && <UpgradePrompt />}
          <HelpSupportMenuItem />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
