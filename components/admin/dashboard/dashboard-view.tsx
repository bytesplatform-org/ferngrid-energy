"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleHelp, FilePen, History, Inbox, LayoutPanelTop, MailCheck, Pencil } from "lucide-react";
import { fullName, interestShort, type EnquiryRecord } from "@/lib/enquiries/types";
import { CONTENT_PAGES } from "@/lib/admin/site-content";
import type { ActivityItem } from "@/lib/admin/site-state";
import { useSiteState } from "@/components/admin/shell/session-context";
import { cn, daysAgo, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Avatar } from "@/components/admin/shared/avatar";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { Gauge, MiniBars, Sparkline } from "@/components/admin/shared/mini-charts";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard } from "@/components/admin/shared/stat-card";
import { StatusBadge } from "@/components/admin/enquiries/status";
import { EnquiryTrend } from "./enquiry-trend";
import { dashboardMetrics, interestBreakdown } from "./metrics";

/** `enquiries`: every enquiry from the database (the rest of the dashboard is the browser demo). */
export function DashboardView({ enquiries }: { enquiries: EnquiryRecord[] }) {
  const data = useSiteState();
  const m = useMemo(() => dashboardMetrics(enquiries), [enquiries]);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const change = m.last30 - m.prev30;
  const editedThisWeek = Object.values(data.savedAt).filter((iso) => iso && daysAgo(iso) < 7).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Good ${greeting()} · ${today}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/admin/enquiries">
                <Inbox /> Open inbox
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/home">
                <Pencil /> Edit Home Page
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          highlight
          label="Enquiries · last 30 days"
          value={m.last30}
          trend={{ value: `${change >= 0 ? "+" : ""}${change}`, label: "vs prior 30d", direction: change > 0 ? "up" : change < 0 ? "down" : "neutral" }}
          chart={<MiniBars values={m.weekly} />}
        />
        <StatCard
          label="New Enquiries"
          value={m.fresh}
          icon={Inbox}
          trend={{ value: `${m.today}`, label: "received today", direction: "neutral" }}
          chart={<Sparkline values={m.daily} color="#4a6438" />}
        />
        <StatCard
          label="Contacted"
          value={`${m.contactRate}%`}
          icon={MailCheck}
          trend={{ value: `${m.awaiting}`, label: "not yet contacted", direction: "neutral" }}
          chart={
            <div className="text-center">
              <Gauge value={m.contactRate} />
              <div className="text-[10px] text-muted-foreground">of all enquiries</div>
            </div>
          }
        />
        <StatCard
          label="Website Pages"
          value={CONTENT_PAGES.length - 1}
          icon={LayoutPanelTop}
          trend={{ value: `${editedThisWeek}`, label: editedThisWeek === 1 ? "page edited this week" : "pages edited this week", direction: "neutral" }}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]">
        <EnquiryTrend enquiries={enquiries} />
        <Card className="min-w-0">
          <CardHeader className="items-center">
            <CardTitle>Recent Enquiries</CardTitle>
            <ViewAll href="/admin/enquiries" />
          </CardHeader>
          <RecentEnquiries enquiries={enquiries} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)_minmax(0,4fr)]">
        <InterestCard enquiries={enquiries} />
        <ContentCard />
        <ActivityCard items={data.activity} />
      </div>
    </div>
  );
}

function RecentEnquiries({ enquiries }: { enquiries: EnquiryRecord[] }) {
  const router = useRouter();
  const rows = enquiries.slice(0, 6);
  if (!rows.length) return <EmptyState icon={Inbox} title="No enquiries yet" className="m-5" />;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Contact</TableHead>
          <TableHead>Interested in</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Received</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((e) => (
          <TableRow key={e.id} className="cursor-pointer" onClick={() => router.push(`/admin/enquiries?enquiry=${e.id}`)}>
            <TableCell>
              <div className="flex items-center gap-2.5">
                <Avatar name={fullName(e)} size="md" />
                <div className="min-w-0 max-w-[240px]">
                  <div className={cn("truncate text-[13px]", e.status === "new" ? "font-semibold" : "font-medium")}>{fullName(e)}</div>
                  <div className="truncate text-[12px] text-muted-foreground">{e.company ?? e.email}</div>
                </div>
              </div>
            </TableCell>
            <TableCell>
              <div className="flex items-center gap-1">
                {e.interests[0] && <Badge variant="outline">{interestShort(e.interests[0])}</Badge>}
                {e.interests.length > 1 && <span className="text-[12px] text-muted-foreground">+{e.interests.length - 1}</span>}
              </div>
            </TableCell>
            <TableCell>
              <StatusBadge status={e.status} />
            </TableCell>
            <TableCell className="whitespace-nowrap text-right text-[13px] text-zinc-600 tabular">{relativeTime(e.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function InterestCard({ enquiries }: { enquiries: EnquiryRecord[] }) {
  const rows = useMemo(() => interestBreakdown(enquiries), [enquiries]);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="min-w-0">
      <CardHeader>
        <div>
          <CardTitle>What Visitors Ask For</CardTitle>
          <CardDescription>Interests ticked on the contact form</CardDescription>
        </div>
      </CardHeader>
      {rows.length === 0 && <p className="px-5 pb-5 text-[13px] text-muted-foreground">Nothing yet: this fills in as enquiries arrive.</p>}
      <ul className="space-y-3 px-5 pb-5">
        {rows.map((r) => (
          <li key={r.index}>
            <Link href={`/admin/enquiries?interest=${r.index}`} className="group block" title={r.label}>
              <div className="flex items-center justify-between gap-3 text-[13px]">
                <span className="truncate group-hover:underline">{interestShort(r.label)}</span>
                <span className="font-medium tabular">{r.count}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-brand" style={{ width: `${(r.count / max) * 100}%` }} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ContentCard() {
  const { savedAt } = useSiteState();
  return (
    <Card className="min-w-0">
      <CardHeader className="items-center">
        <div>
          <CardTitle>Website Content</CardTitle>
          <CardDescription>Every page you can edit</CardDescription>
        </div>
      </CardHeader>
      <ul className="divide-y divide-zinc-100 pb-2">
        {CONTENT_PAGES.map((p) => (
          <li key={p.id}>
            <Link href={p.href} className="flex items-center gap-3 px-5 py-2.5 hover:bg-zinc-50">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-brand-strong">
                {p.id === "faq" ? <CircleHelp className="size-4" /> : <FilePen className="size-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{p.label}</span>
                <span className="block truncate text-[12px] text-muted-foreground">
                  {savedAt[p.id] ? `Edited ${relativeTime(savedAt[p.id]!)}` : p.id === "settings" ? "Applies to every page" : p.live}
                </span>
              </span>
              <ArrowRight className="size-4 text-zinc-300" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ActivityCard({ items }: { items: ActivityItem[] }) {
  return (
    <Card className="min-w-0 lg:col-span-2 xl:col-span-1">
      <CardHeader>
        <div>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Edits saved in this admin</CardDescription>
        </div>
      </CardHeader>
      {items.length === 0 ? (
        <EmptyState icon={History} title="No edits yet" description="Changes you save to the website copy show up here." className="mx-5 mb-5" />
      ) : (
        <ol className="space-y-4 px-5 pb-5">
          {items.slice(0, 6).map((a) => (
            <li key={a.id} className="flex gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />
              <div className="min-w-0">
                <div className="text-[13px] leading-snug">{a.title}</div>
                <div className="mt-0.5 text-[12px] text-muted-foreground">{relativeTime(a.at)}</div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function ViewAll({ href }: { href: string }) {
  return (
    <Button variant="outline" size="sm" asChild>
      <Link href={href}>
        View All <ArrowRight />
      </Link>
    </Button>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}
