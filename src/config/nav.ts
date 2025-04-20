import {
  BarChart2,
  Building2,
  GitCompare,
  MessageSquare,
  HelpCircle,
  Settings,
  Bell,
  Link2,
  CogIcon,
  CreditCard,
  CreditCardIcon,
  WandSparklesIcon,
} from "lucide-react";
import { NavItem } from "@/types/settings";

export const navigationItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: BarChart2,
  },
  {
    title: "Universities",
    href: "/universities",
    icon: Building2,
  },
  // {
  //   title: "Compare",
  //   href: "/compare",
  //   icon: GitCompare,
  // },
  {
    title: "Chatbot",
    href: "/chatbot",
    icon: MessageSquare,
  },
  {
    title: "Essay Genie",
    href: "/essay-genie",
    icon: WandSparklesIcon,
  },
  // {
  //   title: "Help Center",
  //   href: "/help",
  //   icon: HelpCircle,
  // },
];

export const accountItems: NavItem[] = [
  {
    title: "Preferences",
    href: "/preferences",
    icon: Settings,
  },
  // {
  //   title: "Linked Accounts",
  //   href: "/linked-accounts",
  //   icon: Link2,
  // },
  // {
  //   title: "Notifications",
  //   href: "/notifications",
  //   icon: Bell,
  // },
  {
    title: "Settings",
    href: "/settings",
    icon: CogIcon,
  },
];
