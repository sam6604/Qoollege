"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, List, Lock, UserPlus, CheckSquare } from "lucide-react";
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

const counsellorItems = [
  {
    title: "Tasks",
    href: "/counselor/tasks",
    icon: CheckSquare,
  },
  {
    title: "Task Categories",
    href: "/counselor/task-categories",
    icon: List,
  },
  {
    title: "Task Types",
    href: "/counselor/task-types",
    icon: ClipboardList,
  },
];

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

export function CounsellorSidebar() {
  const pathname = usePathname();

  return (
    <Sidebar>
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
            Counsellor Panel
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {counsellorItems.map((item) => {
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
