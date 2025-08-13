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
  GraduationCap,
  NotebookPen,
  User2,
} from "lucide-react";
import { NavItem } from "@/types/settings";

export const navigationItems: NavItem[] = [
  {
    title: "Explore Colleges",
    href: "/universities",
    icon: Building2,
  },
  {
    title: "Recommendations",
    href: "/recommendations",
    icon: GraduationCap,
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
    title: "Test Prep",
    href: "/test-prep",
    icon: NotebookPen,
    children: [
      {
        title: "Statistics",
        href: "/test-prep/stats",
        icon: BarChart2,
      },
      {
        title: "Your Tests",
        href: "/test-prep",
        icon: NotebookPen,
      },
    ],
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
