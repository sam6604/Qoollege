import {
  Accessibility,
  AccessibilityIcon,
    Building2,
    Lock,
    MessageSquare,
  } from "lucide-react";
  import { NavItem } from "@/types/settings";
  
  export const adminNavigationItems: NavItem[] = [
    {
      title: "Universities",
      href: "/admin/universities",
      icon: Building2,
    },
    // {
    //   title: "Compare",
    //   href: "/compare",
    //   icon: GitCompare,
    // },
    {
      title: "Access Management",
      href: "/admin/access-management",
      icon: Lock
    },
    // {
    //   title: "Help Center",
    //   href: "/help",
    //   icon: HelpCircle,
    // },
  ];