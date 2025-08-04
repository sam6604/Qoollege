import {
  BarChart2,
  Building2,
  MessageSquare,
  Settings,
  CogIcon,
  WandSparkles,
  Brain,
  Clipboard,
  Link2,
} from "lucide-react";
import { NavItem } from "@/types/settings";

export const navigationItems: NavItem[] = [
  {
    title: "My Dashboard",
    href: "/",
    icon: BarChart2,
  },
  {
    title: "Explore Colleges",
    href: "/universities",
    icon: Building2,
  },
  {
    title: "Ollie",
    href: "/chatbot",
    icon: MessageSquare,
  },
  {
    title: "Essay Genie",
    href: "/essay-genie",
    // activeMatch: "/essay-genie",
    icon: WandSparkles,
  },
  {
    title: "SAT Coach",
    href: "/sat-coach",
    icon: Brain,
  },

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
  // {
  //   title: "Taskboard",
  //   href: "/counsellor-tasks",
  //   icon: Clipboard,
  // }
];

export const accountItems: NavItem[] = [
  {
    title: "Linked Accounts",
    href: "/linked-accounts",
    icon: Link2,
  },
  // {
  //   title: "Notifications",
  //   href: "/notifications",
  //   icon: Bell,
  // },
];
