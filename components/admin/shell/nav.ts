import { Building2, ChartNoAxesCombined, CircleHelp, ClipboardList, FileText, Gauge, House, Images, Inbox, Info, Kanban, LayoutDashboard, ListTodo, Mail, Mails, Megaphone, Send, Settings, ShieldCheck, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; badge?: "unread" | "tasks"; area?: "dashboard" | "enquiries" | "sales"; partial?: boolean;
  /** A page-copy editor that only saves in this browser (not yet connected to the database). */
  demo?: boolean;
};

export const NAV_GROUPS: { heading?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, area: "dashboard" },
      { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, badge: "unread", area: "enquiries" },
      { href: "/admin/forms", label: "Forms", icon: ClipboardList, area: "enquiries" },
      { href: "/admin/emails", label: "Emails", icon: Mails, area: "enquiries" },
    ],
  },
  {
    heading: "Sales",
    items: [
      { href: "/admin/sales", label: "Sales Overview", icon: ChartNoAxesCombined, area: "sales" },
      { href: "/admin/pipeline", label: "Pipeline", icon: Kanban, area: "sales" },
      { href: "/admin/accounts", label: "Accounts", icon: Building2, area: "sales" },
      { href: "/admin/outreach", label: "Outreach", icon: Send, area: "sales" },
      { href: "/admin/tasks", label: "Tasks", icon: ListTodo, area: "sales", badge: "tasks" },
      { href: "/admin/marketing", label: "Marketing", icon: Megaphone, area: "sales" },
    ],
  },
  {
    heading: "Content",
    items: [
      { href: "/admin/articles", label: "Articles", icon: FileText },
      { href: "/admin/faq", label: "FAQ", icon: CircleHelp },
      { href: "/admin/media", label: "Media Library", icon: Images },
    ],
  },
  {
    heading: "Page copy",
    items: [
      { href: "/admin/home", label: "Home Page", icon: House },
      { href: "/admin/about", label: "About", icon: Info },
      { href: "/admin/nerc", label: "NERC BAL-007-1", icon: ShieldCheck },
      { href: "/admin/fest", label: "FEST", icon: Gauge },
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
