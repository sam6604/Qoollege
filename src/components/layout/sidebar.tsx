"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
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
import { useState } from "react";
import { createCustomerPortalSession } from "@/app/actions/stripe-actions";
import toast from "react-hot-toast";
import Loader from "../ui/loader";
import { HelpSupportDialog } from "@/components/help/help-support-button";
import { type LucideIcon } from "lucide-react";
import Image from "next/image";
import { Crown, Sparkles, MessageSquare, Target, PenTool } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UpgradePopup } from "@/components/ui/upgrade-popup";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

// Define the type for NavItem props
interface NavItemProps {
  href: string;
  icon: LucideIcon;
  title: string;
  subscriptionActive: boolean;
}

// Premium features that require subscription
const PREMIUM_FEATURES = [
  "/sat-coach",
  "/essay-genie",
  "/linked-accounts",
  "/recommendations",
];

function NavItem({
  href,
  icon: Icon,
  title,
  subscriptionActive,
}: NavItemProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();

  const handleClick = (e: React.MouseEvent) => {
    // If feature is premium and user doesn't have subscription, prevent navigation
    if (PREMIUM_FEATURES.includes(href) && !subscriptionActive) {
      e.preventDefault();
      toast.error(
        `${title} requires a premium subscription. Please upgrade to access this feature.`
      );
      return;
    }

    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const isActiveRoute =
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"));

  const isPremiumFeature = PREMIUM_FEATURES.includes(href);
  const isDisabled = isPremiumFeature && !subscriptionActive;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild={!isDisabled}
        isActive={isActiveRoute && !isDisabled}
        className={isDisabled ? "opacity-60 cursor-not-allowed" : ""}
      >
        {isDisabled ? (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4" />
              <span>{title}</span>
            </div>
            <span className="bg-main text-white text-xs px-2 py-1 rounded-full font-medium">
              Upgrade
            </span>
          </div>
        ) : (
          <Link href={href} onClick={handleClick}>
            <Icon className="h-4 w-4" />
            <span>{title}</span>
          </Link>
        )}
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

interface BillingMenuItemProps {
  scid?: string;
}

function BillingMenuItem({ scid }: BillingMenuItemProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { isMobile, setOpenMobile } = useSidebar();

  const handleManageBilling = async () => {
    if (!scid) {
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

  return scid ? (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={handleManageBilling}
        disabled={isLoading || !scid}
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
  const [isUpgradePopupOpen, setIsUpgradePopupOpen] = useState(false);
  const router = useRouter();

  const handleUpgradeClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
    setIsUpgradePopupOpen(true);
  };

  const features = [
    { icon: Sparkles, text: "Curated Recommendations" },
    { icon: MessageSquare, text: "Unlimited Ollie Chat" },
    { icon: Target, text: "SAT Coach" },
    { icon: PenTool, text: "Essay Genie" },
  ];

  return (
    <div className="p-1 rounded-xl bg-main/10 border border-main/20 relative overflow-hidden group hover:shadow-lg transition-all duration-300">
      {/* Animated glow effect */}
      <div className="absolute -inset-0.5 bg-main rounded-xl opacity-75 group-hover:opacity-100 animate-pulse"></div>
      <div className="relative bg-white rounded-lg p-4">
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <Crown className="h-5 w-5 text-main" />
          <h3 className="font-bold text-gray-900">Unlock Premium</h3>
        </div>

        {/* Features list */}
        <div className="space-y-2 mb-4">
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2 text-sm text-gray-700"
            >
              <feature.icon className="h-3.5 w-3.5 text-main" />
              <span>{feature.text}</span>
            </div>
          ))}
        </div>

        {/* CTA Button */}
        <Button
          onClick={handleUpgradeClick}
          className="w-full bg-main hover:bg-main/90 text-white font-semibold py-2 px-4 rounded-lg transition-all duration-200 transform hover:scale-[1.02] shadow-md hover:shadow-lg"
        >
          ✨ Upgrade Now
        </Button>

        {/* Fun copy */}
        <p className="text-xs text-gray-500 text-center mt-2">
          Join hundreds of students crushing their college dreams! 🚀
        </p>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        onSuccess={() => {
          // Ensure UI picks up updated session immediately after success
          router.refresh();
        }}
      />
    </div>
  );
}

interface AppSidebarProps {
  subscriptionActive?: boolean;
  userRoles: string[];
  scid?: string;
}

export function AppSidebar({
  subscriptionActive = true,
  userRoles,
  scid,
}: AppSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const { data: clientSession } = useSession();

  const handleLogoutClick = () => {
    if (isMobile) setOpenMobile(false);
  };

  const handleSubMenuClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const pathname = usePathname();

  const isPreferencesActive = pathname === "/preferences";
  const isSettingsActive = pathname === "/settings";

  const isParent = userRoles.includes("PARENT");

  // Prefer server-provided values, but fall back to client session for immediate updates
  const effectiveSubscriptionActive =
    subscriptionActive || Boolean(clientSession?.user?.isActive);
  const effectiveScid = scid || clientSession?.user?.scid;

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
              {(() => {
                const navItems = isParent
                  ? parentNavigationItems
                  : navigationItems;

                // Separate free and premium items
                const freeItems = navItems.filter(
                  (item) => !PREMIUM_FEATURES.includes(item.href)
                );
                const premiumItems = navItems.filter((item) =>
                  PREMIUM_FEATURES.includes(item.href)
                );

                // Render free items first, then premium items
                return [...freeItems, ...premiumItems].map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                    subscriptionActive={effectiveSubscriptionActive}
                  />
                ));
              })()}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>ACCOUNT</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Profile submenu (free feature) - render first */}
              <SidebarMenuItem className="!focus:bg-current">
                <SidebarMenuButton
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="w-full justify-between "
                >
                  <div className="flex items-center gap-2">
                    <User2 className="h-4 w-4" />
                    <span>Profile</span>
                  </div>
                  {isProfileOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </SidebarMenuButton>

                {isProfileOpen && (
                  <SidebarMenuSub className="mx-2 px-1 border-l border-muted">
                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton
                        asChild
                        isActive={isPreferencesActive}
                        className="hover:bg-main/10 data-[active=true]:bg-primary data-[active=true]:text-white"
                      >
                        <Link href="/preferences" onClick={handleSubMenuClick}>
                          <Settings className="h-4 w-4" />
                          <span>Preferences</span>
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>

                    <SidebarMenuSubItem>
                      <SidebarMenuSubButton
                        asChild
                        isActive={isSettingsActive}
                        className="hover:bg-main/10 data-[active=true]:bg-primary data-[active=true]:text-white"
                      >
                        <Link href="/settings" onClick={handleSubMenuClick}>
                          <CogIcon className="h-4 w-4" />
                          <span>Settings</span>
                        </Link>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>

              {(() => {
                const accountItemsList = isParent
                  ? parentAccountItems
                  : accountItems;

                // Separate free and premium account items
                const freeAccountItems = accountItemsList.filter(
                  (item) => !PREMIUM_FEATURES.includes(item.href)
                );
                const premiumAccountItems = accountItemsList.filter((item) =>
                  PREMIUM_FEATURES.includes(item.href)
                );

                // Render free account items first, then premium account items
                return [...freeAccountItems, ...premiumAccountItems].map(
                  (item) => (
                    <NavItem
                      key={item.href}
                      href={item.href}
                      icon={item.icon}
                      title={item.title}
                      subscriptionActive={effectiveSubscriptionActive}
                    />
                  )
                );
              })()}

              <BillingMenuItem scid={effectiveScid} />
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
          {!effectiveSubscriptionActive && <UpgradePrompt />}
          <HelpSupportMenuItem />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
