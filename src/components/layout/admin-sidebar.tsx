"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  adminNavigationItems,
  counsellorItems,
  testsItems,
  adminManagementItems,
} from "@/config/admin-nav";

import { type LucideIcon } from "lucide-react";
import Image from "next/image";

// Define the type for NavItem props
interface NavItemProps {
  href: string;
  icon: LucideIcon;
  title: string;
  isActive: boolean;
}

function NavItem({ href, icon: Icon, title, isActive }: NavItemProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();

  const handleClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  // Improved active route check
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

interface AdminSidebarProps {
  isSuperuser: boolean;
}

export function AdminSidebar({ isSuperuser }: AdminSidebarProps) {
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="border-b p-1 h-16">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          <Image
            width={150}
            height={39}
            src="/qoollege.png"
            alt="Logo"
            className="p-2"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
            Admin Panel
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {adminNavigationItems.map((item) => {
                // Hide certain routes for non-superusers
                if (
                  (item.href === "/admin/user-management" ||
                    item.href === "/admin/interests" ||
                    item.href === "/admin/recommendations" ||
                    item.href === "/admin/playground") &&
                  !isSuperuser
                ) {
                  return null;
                }

                return (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                    isActive={false}
                  />
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Uncommented this for testing purposes. */}
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">Tests</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {testsItems.map((item) => (
                <NavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  title={item.title}
                  isActive={false}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
            Counsellor Settings
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {counsellorItems.map((item) => (
                <NavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  title={item.title}
                  isActive={false}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Admin Management - Superuser only */}
        {isSuperuser && (
          <SidebarGroup>
            <SidebarGroupLabel className="uppercase">
              Admin Management
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminManagementItems.map((item) => (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    icon={item.icon}
                    title={item.title}
                    isActive={false}
                  />
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      {/* <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <Link href="/logout" onClick={() => {
                const { isMobile, setOpenMobile } = useSidebar();
                if (isMobile) setOpenMobile(false);
              }}>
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
