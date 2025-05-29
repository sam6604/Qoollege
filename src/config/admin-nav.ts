import {
  Lock,
  List,
  LayoutDashboard,
  Building2
} from "lucide-react";
import { NavItem } from "@/types/settings";

// Main navigation items
export const adminNavigationItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard
  },
  {
    title: "Universities",
    href: "/admin/universities",
    icon: Building2,
  },
  // {
  //   title: "Access Management",
  //   href: "/admin/access-management",
  //   icon: Lock
  // },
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
// export const universitySubMenuItems: NavItem[] = [
//   {
//     title: "University Dashboard",
//     href: "/admin/universities/university-dashboard",
//     icon: LayoutDashboard
//   },
//   {
//     title: "Manage Universities",
//     href: "/admin/universities",
//     icon: List
//   },
// ];
