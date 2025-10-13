import {
  BarChart2,
  Building2,
  Settings,
  Clipboard,
  GraduationCap,
  NotebookPen,
  User2,
} from "lucide-react";
import { NavItem } from "@/types/settings";

export const linkedNavigationItems: NavItem[] = [
  {
    title: "Explore Colleges",
    href: "/universities",
    icon: Building2,
  },
  {
    title: "Test Prep",
    href: "/test-prep/stats",
    icon: NotebookPen,
    children: [
      {
        title: "Statistics",
        href: "/test-prep/stats",
        icon: BarChart2,
      },
    ],
  },
  {
    title: "Taskboard",
    href: "/taskboard",
    icon: Clipboard,
  },
  {
    title: "Recommendations",
    href: "/recommendations",
    icon: GraduationCap,
  },
];

export const linkedAccountItems: NavItem[] = [
  {
    title: "Profile",
    href: "/profile",
    icon: User2,
    children: [
      {
        title: "Preferences",
        href: "/preferences",
        icon: Settings,
      },
    ],
  },
];
