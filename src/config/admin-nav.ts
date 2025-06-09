import { Lock, List, LayoutDashboard, Building2, UserPlus } from "lucide-react";
import { NavItem } from "@/types/settings";

// Main navigation items
export const adminNavigationItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Universities",
    href: "/admin/universities",
    icon: Building2,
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
