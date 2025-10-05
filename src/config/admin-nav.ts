import {
  Lock,
  List,
  LayoutDashboard,
  Building2,
  UserPlus,
  User,
  ChartBar,
  FileQuestion,
  ClipboardList,
  Tags,
  Sparkles,
  FileText,
  TestTube,
} from "lucide-react";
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
  // {
  //   title: "Users Dashboard",
  //   href: "/admin/user-dashboard",
  //   icon: User,
  // },
  // {
  //   title: "All Recommendations",
  //   href: "/admin/recommendations",
  //   icon: Sparkles,
  // },
  // {
  //   title: "Access Management",
  //   href: "/admin/access-management",
  //   icon: Lock,
  // },
  // {
  //   title: "Interests Management",
  //   href: "/admin/interests",
  //   icon: Tags,
  // },
  // {
  //   title: "PIQ Management",
  //   href: "/admin/piqs",
  //   icon: FileText,
  // },
  {
    title: "Recommendation Playground",
    href: "/admin/playground",
    icon: TestTube,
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

export const testsItems: NavItem[] = [
  {
    title: "Questions",
    href: "/admin/analytics-dashboard",
    icon: ClipboardList,
  },
];

// University submenu items
export const counsellorItems: NavItem[] = [
  {
    title: "Counsellor Assignment",
    href: "/admin/counsellor-assignment",
    icon: UserPlus,
  },
];
