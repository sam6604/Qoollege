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
  User2,
} from "lucide-react";
import { NavItem } from "@/types/settings";

export const parentNavigationItems: NavItem[] = [
  // {
  //     title: "My Dashboard",
  //     href: "/",
  //     icon: BarChart2,
  // },
  // {
  //     title: "Ollie",
  //     href: "/chatbot",
  //     icon: MessageSquare,
  // },
  // {
  //     title: "SAT Coach",
  //     href: "/sat-coach",
  //     icon: Brain,
  // },
  // {
  //     title: "Essay Genie",
  //     href: "/essay-genie",
  //     // activeMatch: "/essay-genie",
  //     icon: WandSparkles,
  // },
  {
    title: "Explore Colleges",
    href: "/universities",
    icon: Building2,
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

export const parentAccountItems: NavItem[] = [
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
      {
        title: "Settings",
        href: "/settings",
        icon: CogIcon,
      },
    ],
  },
  // {
  //   title: "Preferences",
  //   href: "/preferences",
  //   icon: Settings,
  // },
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
  // {
  //     title: "Settings",
  //     href: "/settings",
  //     icon: CogIcon,
  // },
];
