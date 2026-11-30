import { CircleHelp, Gauge, House, Inbox, Info, LayoutDashboard, Mail, Settings, ShieldCheck, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; badge?: "unread"; area?: "dashboard" | "enquiries"; partial?: boolean };

export const NAV_GROUPS: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, area: "dashboard" },
      { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, badge: "unread", area: "enquiries" },
    ],
  },
  {
    heading: "Website",
    items: [
      { href: "/admin/home", label: "Home Page", icon: House },
      { href: "/admin/about", label: "About", icon: Info },
      { href: "/admin/nerc", label: "NERC BAL-007-1", icon: ShieldCheck },
      { href: "/admin/fest", label: "FEST", icon: Gauge },
      { href: "/admin/faq", label: "FAQ", icon: CircleHelp },
      { href: "/admin/contact", label: "Contact", icon: Mail },
    ],
  },
  {
    heading: "Settings",
    items: [{ href: "/admin/settings", label: "Site Settings", icon: Settings, partial: true }],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export const BRAND = { name: "FernGrid", subtitle: "Website Admin" } as const;

/** The website, for "View site" links (opened in a new tab: it uses a different layout). */
export const SITE_HREF = "/";
