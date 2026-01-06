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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
  const { isMobile, setOpenMobile, state } = useSidebar();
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

  const menuButton = (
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
            <span className="group-data-[collapsible=icon]:sr-only">
              {title}
            </span>
          </div>
          <LockIcon className="h-4 w-4 group-data-[collapsible=icon]:hidden" />
        </div>
      ) : (
        <Link href={finalHref} onClick={handleClick}>
          <Icon className="h-4 w-4" />
          <span className="group-data-[collapsible=icon]:sr-only">{title}</span>
        </Link>
      )}
    </SidebarMenuButton>
  );

  // Show tooltip in collapsed state
  if (state === "collapsed") {
    return (
      <SidebarMenuItem>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>{menuButton}</TooltipTrigger>
            <TooltipContent side="right">
              <p>{title}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </SidebarMenuItem>
    );
  }

  return <SidebarMenuItem>{menuButton}</SidebarMenuItem>;
}

interface BillingMenuItemProps {
  scid?: string;
}

function BillingMenuItem({ scid }: BillingMenuItemProps) {
  const [isLoading, setIsLoading] = useState(false);
  const { isMobile, setOpenMobile, state } = useSidebar();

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

  const menuButton = (
    <SidebarMenuButton
      onClick={handleManageBilling}
      disabled={isLoading || !scid}
    >
      {isLoading ? (
        <Loader className="h-4 w-4 animate-spin" />
      ) : (
        <CreditCardIcon className="h-4 w-4" />
      )}
      <span className="group-data-[collapsible=icon]:sr-only">Billing</span>
    </SidebarMenuButton>
  );

  return scid ? (
    <SidebarMenuItem>
      {state === "collapsed" ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>{menuButton}</TooltipTrigger>
            <TooltipContent side="right">
              <p>Billing</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        menuButton
      )}
    </SidebarMenuItem>
  ) : (
    <></>
  );
}

function HelpSupportMenuItem() {
  const [isHelpDialogOpen, setIsHelpDialogOpen] = useState(false);
  const { isMobile, setOpenMobile, state } = useSidebar();

  const handleHelpClick = () => {
    setIsHelpDialogOpen(true);
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const menuButton = (
    <SidebarMenuButton onClick={handleHelpClick}>
      <MessageCircleQuestion className="h-4 w-4" />
      <span className="group-data-[collapsible=icon]:sr-only">
        Help & Support
      </span>
    </SidebarMenuButton>
  );

  return (
    <>
      <SidebarMenuItem>
        {state === "collapsed" ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>{menuButton}</TooltipTrigger>
              <TooltipContent side="right">
                <p>Help & Support</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          menuButton
        )}
      </SidebarMenuItem>
      <HelpSupportDialog
        open={isHelpDialogOpen}
        onOpenChange={setIsHelpDialogOpen}
      />
    </>
  );
}

function UpgradePrompt({
  studentId,
  linkageType,
}: {
  studentId?: string;
  linkageType?: "GENERAL" | "COUNSELOR";
}) {
  const { isMobile, setOpenMobile, state } = useSidebar();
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

  // In collapsed mode, show a simple upgrade button
  if (state === "collapsed") {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={handleUpgradeClick}
          className="h-8 w-8 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          <Crown className="h-4 w-4" />
          <span className="sr-only">Upgrade</span>
        </SidebarMenuButton>
        <UpgradePopup
          isOpen={isUpgradePopupOpen}
          onClose={() => setIsUpgradePopupOpen(false)}
          studentId={studentId}
          linkageType={linkageType}
        />
      </SidebarMenuItem>
    );
  }

  return (
    <div className="relative mb-2">
      {/* Gradient background glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-primary/10 to-primary/5 dark:from-primary/30 dark:via-primary/20 dark:to-primary/10 rounded-2xl blur-xl transition-all duration-500 group-hover:blur-2xl" />

      {/* Main card */}
      <div className="relative bg-gradient-to-br from-card via-card to-primary/5 dark:to-primary/10 rounded-2xl border border-primary/20 dark:border-primary/30 shadow-lg hover:shadow-xl transition-all duration-300 overflow-hidden">
        {/* Subtle shine effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent dark:from-white/10 pointer-events-none" />

        {/* Crown icon with glow */}
        <div className="relative pt-4 pb-3 px-4">
          <div className="flex items-center justify-center mb-2">
            <div className="relative">
              <div className="absolute inset-0 bg-primary/30 dark:bg-primary/40 blur-md rounded-full animate-pulse" />
              <div className="relative bg-gradient-to-br from-primary to-primary/80 p-2.5 rounded-xl shadow-lg">
                <Crown className="h-5 w-5 text-primary-foreground" />
              </div>
            </div>
          </div>
          <h3 className="text-center font-bold text-base bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
            Unlock Premium
          </h3>
        </div>

        {/* Features list with better styling */}
        <div className="px-4 pb-3 space-y-2.5">
          {features.map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-2.5 text-sm group/item"
            >
              <div className="flex-shrink-0 w-6 h-6 rounded-lg bg-primary/10 dark:bg-primary/100 flex items-center justify-center group-hover/item:bg-primary/20 dark:group-hover/item:bg-primary/30 transition-colors">
                <feature.icon className="h-3.5 w-3.5 dark:text-white text-primary" />
              </div>
              <span className="text-foreground/80 dark:text-foreground/90 font-medium text-sm">
                {feature.text}
              </span>
            </div>
          ))}
        </div>

        {/* CTA Button with enhanced styling */}
        <div className="px-2 pb-4">
          <Button
            onClick={handleUpgradeClick}
            className="w-full bg-gradient-to-r from-primary via-primary to-primary/90 hover:from-primary/90 hover:via-primary hover:to-primary text-primary-foreground font-bold py-2.5 px-4 rounded-xl transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg shadow-md relative overflow-hidden group/btn"
          >
            <span className="relative z-10 flex items-center justify-center gap-2">
              <Sparkles className="h-4 w-4 animate-pulse" />
              Upgrade Now
            </span>
            {/* Button shine effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover/btn:translate-x-[100%] transition-transform duration-1000" />
          </Button>
        </div>

        {/* Fun copy with better styling */}
        <div className="px-2 pb-4 pt-2 border-t border-primary/10 dark:border-primary/20">
          <p className="text-xs text-center text-foreground/60 dark:text-foreground/70 font-medium">
            Join hundreds of students crushing their goals! 🚀
          </p>
        </div>
      </div>

      {/* Upgrade Popup */}
      <UpgradePopup
        isOpen={isUpgradePopupOpen}
        onClose={() => setIsUpgradePopupOpen(false)}
        studentId={studentId}
        linkageType={linkageType}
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
  const { isMobile, setOpenMobile, state } = useSidebar();
  const pathname = usePathname();
  const { selectedStudentId } = useLinkedAccount();
  const [isOpen, setIsOpen] = useState(() => {
    return pathname === item.href || pathname.startsWith(item.href + "/");
  });

  const isParentActive =
    pathname === item.href || pathname.startsWith(item.href + "/");

  const handleParentClick = () => {
    if (state === "collapsed") {
      // In collapsed mode, navigate directly to the parent item
      return;
    }
    setIsOpen((prev) => !prev);
  };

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

  const menuButton = (
    <SidebarMenuButton
      onClick={handleParentClick}
      className="w-full justify-between"
      isActive={isParentActive}
      size={"lg"}
    >
      <div className="flex items-center gap-2">
        <ParentIcon className="h-4 w-4" />
        <span className="group-data-[collapsible=icon]:sr-only">
          {item.title}
        </span>
      </div>
      <div className="group-data-[collapsible=icon]:hidden">
        {isOpen ? (
          <ChevronDown className="h-4 w-4" />
        ) : (
          <ChevronRight className="h-4 w-4" />
        )}
      </div>
    </SidebarMenuButton>
  );

  return (
    <SidebarMenuItem>
      {state === "collapsed" ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>{menuButton}</TooltipTrigger>
            <TooltipContent side="right">
              <p>{item.title}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        menuButton
      )}

      {isOpen &&
        state === "expanded" &&
        item.children &&
        item.children.length > 0 && (
          <SidebarMenuSub className="mx-2 px-1 border-l border-white/10">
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
  linkageType?: "GENERAL" | "COUNSELOR";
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
  linkageType,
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
  const shouldShowUpgrade = (
    subscriptionActive: boolean,
    isViewingAsLinked: boolean,
    hasStudentRole: boolean,
    isLinked: boolean,
    linkageType?: string
  ) => {
    return (
      !subscriptionActive &&
      ((!isViewingAsLinked && hasStudentRole) ||
        (isViewingAsLinked && isLinked && linkageType === "GENERAL"))
    );
  };

  return (
    <Sidebar variant="floating" collapsible="icon" className="">
      <SidebarHeader className="p-1 h-auto items-center">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          <div className="group-data-[collapsible=icon]:hidden">
            <Image
              width={150}
              height={39}
              src="/qoollege.png"
              alt="logo"
              className="block dark:hidden px-2 pt-3 ml-2"
            />
            <Image
              width={150}
              height={39}
              src="/qoollege-dark.png"
              alt="logo"
              className="hidden dark:block px-2 pt-3 ml-2"
            />
          </div>
          <div className="hidden group-data-[collapsible=icon]:block">
            <Image
              width={32}
              height={32}
              src="/favicon.ico"
              alt="logo"
              className="mx-auto"
            />
          </div>
        </Link>
        {canViewStudentAccounts && (
          <div className="group-data-[collapsible=icon]:hidden w-full">
            <AccountSwitcher
              hasStudentRole={hasStudentRole}
              currentUser={currentUser}
            />
          </div>
        )}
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
            <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden">
              ACCOUNT
            </SidebarGroupLabel>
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

          {shouldShowUpgrade(
            effectiveSubscriptionActive,
            isViewingAsLinkedAccount,
            hasStudentRole,
            isLinked,
            linkageType
          ) && (
            <UpgradePrompt
              studentId={
                isViewingAsLinkedAccount
                  ? (effectiveStudentId as string)
                  : undefined
              }
              linkageType={linkageType}
            />
          )}

          <HelpSupportMenuItem />
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
