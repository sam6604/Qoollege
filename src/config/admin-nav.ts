import { Lock, List, LayoutDashboard, Building2, UserPlus, User } from "lucide-react";
import { NavItem } from "@/types/settings";

// Main navigation items
export const adminNavigationItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Colleges",
    href: "/admin/universities",
    icon: Building2,
  },
  {
    title: "Users Dashboard",
    href: "/admin/user-dashboard",
    icon: User,
  },
  {
    title: "Access Management",
    href: "/admin/access-management",
    icon: Lock,
  },
  // Uncomment these if you want to add them back
  // {
  //   title: "Compare",
  //   href: "/compare",
  //   icon: GitCompare,
  // },
  // {
  //   title: "Help Center",
  //   href: "/help",
  //   icon: HelpCircle,
  // },
];

// University submenu items
export const counsellorItems: NavItem[] = [
  {
    title: "Counsellor Assignment",
    href: "/admin/counsellor-assignment",
    icon: UserPlus,
  },
];
