"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  CogIcon,
  CreditCardIcon,
  LockIcon,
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
import { linkedNavigationItems, linkedAccountItems } from "@/config/linked-nav";
import { AccountSwitcher } from "@/components/linked-accounts/account-switcher";
import { useLinkedAccount } from "@/contexts/linked-account-context";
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
import { NavItem as NavItemType } from "@/types/settings";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";

// Define the type for NavItem props
interface NavItemProps {
  href: string;
  icon: LucideIcon;
  title: string;
  subscriptionActive: boolean;
  isLinked?: boolean;
}

// Premium features that require subscription
const PREMIUM_FEATURES = [
  "/sat-coach",
  "/essay-genie",
  // "/linked-accounts",
  "/preferences",
];

// Features that show preview mode for non-subscribed users
const PREVIEW_FEATURES = ["/recommendations"];

function NavItem({
  href,
  icon: Icon,
  title,
  subscriptionActive,
  isLinked = false,
}: NavItemProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { selectedStudentId } = useLinkedAccount();

  const handleClick = (e: React.MouseEvent) => {
    // If feature is premium and user doesn't have subscription, prevent navigation
    // But allow preview features to be accessed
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

  // Automatically append studentId for linked users
  const finalHref =
    isLinked && selectedStudentId
      ? `${href}${href.includes("?") ? "&" : "?"}studentId=${selectedStudentId}`
      : href;

  const isActiveRoute =
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"));

  const isPremiumFeature = PREMIUM_FEATURES.includes(href);
  const isPreviewFeature = PREVIEW_FEATURES.includes(href);
  const isDisabled = isPremiumFeature && !subscriptionActive;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild={!isDisabled}
        isActive={isActiveRoute && !isDisabled}
        size={"lg"}
        className={isDisabled ? "opacity-60 cursor-not-allowed" : ""}
      >
        {isDisabled ? (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4" />
              <span>{title}</span>
            </div>
            <LockIcon className="h-4 w-4" />
          </div>
        ) : (
          <Link href={finalHref} onClick={handleClick}>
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
    <div className="p-1 rounded-xl bg-primary/10 border border-primary/20 relative overflow-hidden group hover:shadow-lg transition-all duration-300">
      {/* Animated glow effect */}
      <div className="absolute -inset-0.5 bg-primary rounded-xl opacity-75 group-hover:opacity-100 animate-pulse"></div>
      <div className="relative bg-card rounded-lg p-4">
        {/* Header */}
        <div className="flex items-center gap-2 mb-3">
          <Crown className="h-5 w-5 text-primary" />
          <h3 className="font-bold text-foreground">Unlock Premium</h3>
        </div>

        {/* Features list */}
        <div className="space-y-2 mb-4">
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2 text-sm text-muted-foreground"
            >
              <feature.icon className="h-3.5 w-3.5 text-primary" />
              <span>{feature.text}</span>
            </div>
          ))}
        </div>

        {/* CTA Button */}
        <Button
          onClick={handleUpgradeClick}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-2 px-4 rounded-lg transition-all duration-200 transform hover:scale-[1.02] shadow-md hover:shadow-lg"
        >
          ✨ Upgrade Now
        </Button>

        {/* Fun copy */}
        <p className="text-xs text-muted-foreground text-center mt-2">
          Join hundreds of students crushing their college dreams! 🚀
        </p>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
      />
    </div>
  );
}

function CollapsibleNavItem({
  item,
  subscriptionActive,
  isLinked = false,
}: {
  item: NavItemType;
  subscriptionActive: boolean;
  isLinked?: boolean;
}) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const { selectedStudentId } = useLinkedAccount();
  const [isOpen, setIsOpen] = useState(() => {
    return pathname === item.href || pathname.startsWith(item.href + "/");
  });

  const isParentActive =
    pathname === item.href || pathname.startsWith(item.href + "/");

  const handleParentClick = () => setIsOpen((prev) => !prev);

  const handleChildClick = (
    e: React.MouseEvent,
    href: string,
    title: string
  ) => {
    // If feature is premium and user doesn't have subscription, prevent navigation
    // But allow preview features to be accessed
    if (PREMIUM_FEATURES.includes(href) && !subscriptionActive) {
      e.preventDefault();
      toast.error(
        `${title} requires a premium subscription. Please upgrade to access this feature.`
      );
      return;
    }
    if (isMobile) setOpenMobile(false);
  };

  const ParentIcon = item.icon;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={handleParentClick}
        className="w-full justify-between"
        isActive={isParentActive}
        size={"lg"}
      >
        <div className="flex items-center gap-2">
          <ParentIcon className="h-4 w-4" />
          <span>{item.title}</span>
        </div>
        {isOpen ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </SidebarMenuButton>

      {isOpen && item.children && item.children.length > 0 && (
        <SidebarMenuSub className="mx-2 px-1 border-l border-muted">
          {item.children.map((child) => {
            const ChildIcon = child.icon;
            const href = child.href;
            const title = child.title;
            // Automatically append studentId for linked users
            const finalHref =
              isLinked && selectedStudentId
                ? `${href}${href.includes("?") ? "&" : "?"}studentId=${selectedStudentId}`
                : href;
            const isActive = pathname === href;
            const isChildPremium = PREMIUM_FEATURES.includes(href);
            const isDisabled = isChildPremium && !subscriptionActive;

            return (
              <SidebarMenuSubItem key={href}>
                <SidebarMenuSubButton
                  size="md"
                  asChild={!isDisabled}
                  isActive={isActive && !isDisabled}
                  className={
                    "" + (isDisabled ? " opacity-60 cursor-not-allowed" : "")
                  }
                >
                  {isDisabled ? (
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2">
                        <ChildIcon className="h-4 w-4" />
                        <span>{title}</span>
                      </div>
                      <LockIcon className="h-4 w-4" />
                    </div>
                  ) : (
                    <Link
                      href={finalHref}
                      onClick={(e) => handleChildClick(e, href, title)}
                    >
                      <ChildIcon className="h-4 w-4" />
                      <span>{title}</span>
                    </Link>
                  )}
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            );
          })}
        </SidebarMenuSub>
      )}
    </SidebarMenuItem>
  );
}

interface AppSidebarProps {
  subscriptionActive?: boolean;
  userRoles: string[];
  scid?: string;
  currentUser?: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    currentGrade: string | null;
  };
}

export function AppSidebar({
  subscriptionActive = true,
  userRoles,
  scid,
  currentUser,
}: AppSidebarProps) {
  const searchParams = useSearchParams();
  const { selectedStudentId } = useLinkedAccount();

  const isParent = userRoles.includes("PARENT");
  const isLinked = userRoles.includes("LINKED");
  const isCounselor = userRoles.includes("COUNSELOR");
  const hasStudentRole = userRoles.includes("STUDENT");

  // Users who can view student accounts (either LINKED or COUNSELOR)
  const canViewStudentAccounts = isLinked || isCounselor;

  // Determine if user is viewing as themselves or a linked/counselor account
  // For STUDENT+LINKED users: viewing as self = normal student experience
  // For LINKED-only or COUNSELOR users: always viewing a student account when one is selected
  const urlStudentId = searchParams.get("studentId");
  const effectiveStudentId = urlStudentId || selectedStudentId;

  const isViewingAsLinkedAccount =
    canViewStudentAccounts &&
    (hasStudentRole
      ? Boolean(effectiveStudentId && effectiveStudentId !== currentUser?.id)
      : Boolean(effectiveStudentId)); // LINKED-only or COUNSELOR users view student accounts when selected

  // Prefer server-provided values, but fall back to client session for immediate updates
  const effectiveSubscriptionActive = subscriptionActive;
  const effectiveScid = scid;
  console.log(currentUser);
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="p-1 h-auto items-center">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          {/* <img src="/logo.svg" alt="Logo" className="h-4/6 p-2 my-auto" /> */}
          <>
            <Image
              width={150}
              height={39}
              src={"/qoollege.png"}
              alt="logo"
              className="block dark:hidden px-2 pt-3 ml-2"
            />
            <Image
              width={150}
              height={39}
              src={"/qoollege-dark.png"}
              alt="logo"
              className="hidden dark:block px-2 pt-3 ml-2"
            />
          </>
        </Link>
        {canViewStudentAccounts && (
          <AccountSwitcher
            hasStudentRole={hasStudentRole}
            currentUser={currentUser}
          />
        )}
        <div className="bg-gray-400/50 rounded-md p-2 w-[95%] mx-4 flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={currentUser?.image || undefined}
              alt={currentUser?.name}
            />
            <AvatarFallback>
              {currentUser?.name
                ?.split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")
                .toUpperCase() || ""}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <h3 className="text-sm">
              Hi, {currentUser?.name.split(" ")[0] ?? ""}
            </h3>
            <p className="text-xs text-primary">
              Grade {currentUser?.currentGrade ?? ""}
            </p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          {/* <SidebarGroupLabel>NAVIGATION</SidebarGroupLabel> */}
          <SidebarGroupContent>
            <SidebarMenu>
              {(() => {
                // Determine which navigation to show based on current view context
                const navItems = isViewingAsLinkedAccount
                  ? linkedNavigationItems
                  : isParent
                    ? parentNavigationItems
                    : navigationItems;

                // Separate free, preview, and premium items
                const freeItems = navItems.filter(
                  (item) =>
                    !PREMIUM_FEATURES.includes(item.href) &&
                    !PREVIEW_FEATURES.includes(item.href)
                );
                const previewItems = navItems.filter((item) =>
                  PREVIEW_FEATURES.includes(item.href)
                );
                const premiumItems = navItems.filter((item) =>
                  PREMIUM_FEATURES.includes(item.href)
                );

                // Render free items first, then preview items, then premium items
                return [...freeItems, ...previewItems, ...premiumItems]
                  .filter((item) => {
                    // Hide preferences page for free users
                    if (
                      item.href === "/preferences" &&
                      !effectiveSubscriptionActive
                    ) {
                      return false;
                    }
                    return true;
                  })
                  .map((item) =>
                    item.children && item.children.length > 0 ? (
                      <CollapsibleNavItem
                        key={item.href}
                        item={item as NavItemType}
                        subscriptionActive={effectiveSubscriptionActive}
                        isLinked={isViewingAsLinkedAccount}
                      />
                    ) : (
                      <NavItem
                        key={item.href}
                        href={item.href}
                        icon={item.icon}
                        title={item.title}
                        subscriptionActive={effectiveSubscriptionActive}
                        isLinked={isViewingAsLinkedAccount}
                      />
                    )
                  );
              })()}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {!isViewingAsLinkedAccount && (
          <SidebarGroup>
            <SidebarGroupLabel>ACCOUNT</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {(() => {
                  const accountItemsList = isViewingAsLinkedAccount
                    ? linkedAccountItems
                    : isParent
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
                  return [...freeAccountItems, ...premiumAccountItems]
                    .filter((item) => {
                      // Hide preferences page for free users
                      if (
                        item.href === "/preferences" &&
                        !effectiveSubscriptionActive
                      ) {
                        return false;
                      }
                      return true;
                    })
                    .map((item) =>
                      item.children && item.children.length > 0 ? (
                        <CollapsibleNavItem
                          key={item.href}
                          item={item as NavItemType}
                          subscriptionActive={effectiveSubscriptionActive}
                          isLinked={isViewingAsLinkedAccount}
                        />
                      ) : (
                        <NavItem
                          key={item.href}
                          href={item.href}
                          icon={item.icon}
                          title={item.title}
                          subscriptionActive={effectiveSubscriptionActive}
                          isLinked={isViewingAsLinkedAccount}
                        />
                      )
                    );
                })()}

                <BillingMenuItem scid={effectiveScid} />
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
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
          {/* TODO: Allow linked users to upgrade on behalf of the student */}
          {!effectiveSubscriptionActive && !isViewingAsLinkedAccount && (
            <UpgradePrompt />
          )}
          <HelpSupportMenuItem />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
