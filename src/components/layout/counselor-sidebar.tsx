"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, List, Home, ListPlus } from "lucide-react";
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

import { type LucideIcon } from "lucide-react";
import Image from "next/image";

const counselorItems = [
  {
    title: "Dashboard",
    href: "/counselor",
    icon: Home,
  },
  {
    title: "Bulk Task Create",
    href: "/counselor/bulk-task-create",
    icon: ListPlus,
  },
  // {
  //   title: "Task Categories",
  //   href: "/counselor/task-categories",
  //   icon: List,
  // },
  // {
  //   title: "Task Types",
  //   href: "/counselor/task-types",
  //   icon: ClipboardList,
  // },
];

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

  // Improved active route check - exact match for dashboard, prefix match for others
  const isActiveRoute =
    href === "/counselor"
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/");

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

export function CounselorSidebar() {
  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="border-b p-1 h-16">
        <Link className="font-bold leading-relaxed tracking-wide" href="/">
          <Image
            width={150}
            height={39}
            src="/qoollege.png"
            alt="Logo"
            className="block dark:hidden p-2"
          />
          <Image
            width={150}
            height={39}
            src="/qoollege-dark.png"
            alt="Logo"
            className="hidden dark:block p-2"
          />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="uppercase">
            Counselor Panel
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {counselorItems.map((item) => (
                <NavItem
                  key={item.href}
                  href={item.href}
                  icon={item.icon}
                  title={item.title}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

