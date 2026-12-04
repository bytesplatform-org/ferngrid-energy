"use client";
import { useState } from "react";
import { CalendarCheck, ClipboardCheck, ClipboardList, Copy, Link2, Megaphone, Plus } from "lucide-react";
import { toast } from "sonner";
import { SITE } from "@/lib/content";
import { SOURCES, WON_STAGES, sum, type Campaign } from "@/lib/admin/sales";
import { markQuestionnaireReturned, setBookingStatus } from "@/lib/admin/sales-actions";
import { cn, daysUntil, formatDate, formatMoney, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Avatar } from "@/components/admin/shared/avatar";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard } from "@/components/admin/shared/stat-card";
import { CampaignDialog } from "./dialogs";
import { usePanels, useSales } from "./shared";

/** Questionnaire funnel, bookings, lead sources and campaigns. `embedded` leaves out the page header (the Marketing page has its own). */
export function MarketingView({ embedded = false }: { embedded?: boolean }) {
  const sales = useSales();
  const { openAccount } = usePanels();
  // The campaign being edited: "new", a campaign, or null when the dialog is closed.
  const [editing, setEditing] = useState<Campaign | "new" | null>(null);
  const q = sales.questionnaires;
  const returned = q.filter((x) => x.returnedAt);
  const consulted = new Set(sales.bookings.filter((b) => b.kind === "Consultation" && b.status === "held").map((b) => b.accountId));
  const qAccounts = new Set(q.map((x) => x.accountId));
  const consultedFromQ = [...qAccounts].filter((id) => consulted.has(id)).length;
  const wonFromQ = sales.deals.filter((d) => WON_STAGES.includes(d.stage) && qAccounts.has(d.accountId)).length;
  const funnel = [
    { label: "Questionnaire sent", value: q.length },
    { label: "Returned", value: returned.length },
    { label: "Consultation held", value: consultedFromQ },
    { label: "Became a customer", value: wonFromQ },
  ];
  const max = Math.max(1, funnel[0].value);
  const bookings = [...sales.bookings].sort((a, b) => b.at.localeCompare(a.at));
  const upcoming = bookings.filter((b) => b.status === "scheduled" && daysUntil(b.at) >= 0).length;
  const showed = bookings.filter((b) => b.status !== "scheduled");
  const showRate = showed.length ? Math.round((showed.filter((b) => b.status === "held").length / showed.length) * 100) : 0;
  const bookingLink = `${SITE.url}/contact#consultation`;

  const sources = SOURCES.map((s) => {
    const deals = sales.deals.filter((d) => d.source === s);
    const won = deals.filter((d) => WON_STAGES.includes(d.stage));
    return { source: s, accounts: sales.accounts.filter((a) => a.source === s).length, deals: deals.length, won: won.length, value: sum(won) };
  }).filter((x) => x.accounts || x.deals);
  const maxAcc = Math.max(1, ...sources.map((s) => s.accounts));

  return (
    <div className="flex flex-col gap-5">
      {!embedded && <PageHeader title="Marketing" description="Lead magnet, consultation bookings, lead sources and campaigns" className="mb-0" />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="Questionnaires sent" value={q.length} hint={`${returned.length} returned`} />
        <StatCard label="Return rate" value={`${q.length ? Math.round((returned.length / q.length) * 100) : 0}%`} icon={ClipboardCheck} hint="ERA Assumptions Questionnaire" />
        <StatCard label="Meetings booked" value={sales.bookings.length} icon={CalendarCheck} hint={`${upcoming} upcoming`} />
        <StatCard label="Show rate" value={`${showRate}%`} icon={CalendarCheck} hint="Meetings held vs. no-shows" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Questionnaire funnel</CardTitle>
              <CardDescription>From the free ERA Assumptions Questionnaire to a signed package</CardDescription>
            </div>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5">
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div className="flex items-center justify-between text-[13px]">
                  <span>{f.label}</span>
                  <span className="font-semibold tabular">
                    {f.value}
                    {i > 0 && funnel[i - 1].value > 0 && <span className="ml-2 text-[11px] font-normal text-muted-foreground">{Math.round((f.value / funnel[i - 1].value) * 100)}%</span>}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-100">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(f.value / max) * 100}%`, opacity: 1 - i * 0.15 }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Lead sources</CardTitle>
              <CardDescription>Where accounts come from, and what they turn into</CardDescription>
            </div>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source</TableHead>
                <TableHead>Accounts</TableHead>
                <TableHead className="text-right">Deals</TableHead>
                <TableHead className="text-right">Won</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sources.map((s) => (
                <TableRow key={s.source}>
                  <TableCell className="text-[13px] font-medium">{s.source}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${(s.accounts / maxAcc) * 100}%` }} />
                      </div>
                      <span className="text-[12px] tabular">{s.accounts}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-[13px] tabular">{s.deals}</TableCell>
                  <TableCell className="text-right text-[13px] tabular">{s.won ? `${s.won} · ${formatMoney(s.value)}` : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader className="items-center">
            <div>
              <CardTitle>Consultation bookings</CardTitle>
              <CardDescription>30-minute technical consultations and FEST demos</CardDescription>
            </div>
          </CardHeader>
          <div className="mx-5 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border px-4 py-3">
            <Link2 className="size-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] text-muted-foreground">Booking link for emails and the website</div>
              <div className="truncate font-mono text-[12.5px]">{bookingLink}</div>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                navigator.clipboard?.writeText(bookingLink).catch(() => {});
                toast.success("Booking link copied");
              }}
            >
              <Copy /> Copy
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Meeting</TableHead>
                <TableHead>When</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!bookings.length && (
                <TableRow>
                  <TableCell colSpan={4} className="py-6 text-center text-[13px] text-muted-foreground">
                    No consultations or demos booked yet.
                  </TableCell>
                </TableRow>
              )}
              {bookings.map((b) => {
                const a = sales.accounts.find((x) => x.id === b.accountId);
                const c = sales.contacts.find((x) => x.id === b.contactId);
                const past = daysUntil(b.at) < 0;
                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <button className="flex items-center gap-2.5 text-left" onClick={() => a && openAccount(a.id)}>
                        <Avatar name={a?.name ?? "?"} size="md" />
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium">{a?.name}</span>
                          <span className="block truncate text-[12px] text-muted-foreground">{c?.name}</span>
                        </span>
                      </button>
                    </TableCell>
                    <TableCell className="text-[13px]">{b.kind}</TableCell>
                    <TableCell className="whitespace-nowrap text-[13px] text-zinc-600">{formatDate(b.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</TableCell>
                    <TableCell>
                      {b.status === "scheduled" && past ? (
                        <div className="flex gap-1">
                          <Button size="xs" variant="outline" onClick={() => setBookingStatus(b.id, "held")}>
                            Held
                          </Button>
                          <Button size="xs" variant="ghost" onClick={() => setBookingStatus(b.id, "no-show")}>
                            No-show
                          </Button>
                        </div>
                      ) : (
                        <Badge variant={b.status === "held" ? "success" : b.status === "no-show" ? "danger" : "info"} dot>
                          {b.status === "held" ? "Held" : b.status === "no-show" ? "No-show" : "Scheduled"}
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Questionnaires out</CardTitle>
              <CardDescription>Waiting to come back</CardDescription>
            </div>
          </CardHeader>
          <ul className="space-y-2 px-5 pb-5">
            {q.filter((x) => !x.returnedAt).length ? (
              q
                .filter((x) => !x.returnedAt)
                .map((x) => {
                  const a = sales.accounts.find((y) => y.id === x.accountId);
                  const c = sales.contacts.find((y) => y.id === x.contactId);
                  return (
                    <li key={x.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                      <ClipboardList className="size-4 shrink-0 text-brand-strong" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-medium">{a?.name}</div>
                        <div className="truncate text-[12px] text-muted-foreground">
                          {c?.name} · sent {relativeTime(x.sentAt)}
                        </div>
                      </div>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          markQuestionnaireReturned(x.id);
                          toast.success("Marked as returned");
                        }}
                      >
                        Returned
                      </Button>
                    </li>
                  );
                })
            ) : (
              <li className="text-[13px] text-muted-foreground">{q.length ? "Every questionnaire has come back." : "No questionnaires sent yet."}</li>
            )}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Campaigns</CardTitle>
            <CardDescription>Reach, clicks, enquiries and deals for each campaign. Click one to update its numbers.</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
            <Plus /> New campaign
          </Button>
        </CardHeader>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Campaign</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead className="text-right">Reached</TableHead>
              <TableHead className="text-right">Clicks</TableHead>
              <TableHead className="text-right">Enquiries</TableHead>
              <TableHead className="text-right">Deals</TableHead>
              <TableHead className="text-right">Started</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!sales.campaigns.length && (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-[13px] text-muted-foreground">
                  No campaigns yet. Add one to track how each channel brings in enquiries and deals.
                </TableCell>
              </TableRow>
            )}
            {sales.campaigns.map((c) => (
              <TableRow key={c.id} className="cursor-pointer" onClick={() => setEditing(c)}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-primary-soft text-brand-strong">
                      <Megaphone className="size-4" />
                    </span>
                    <span className="text-[13px] font-medium">{c.name}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{c.channel}</Badge>
                </TableCell>
                <TableCell className="text-right text-[13px] tabular">{c.reached.toLocaleString()}</TableCell>
                <TableCell className="text-right text-[13px] tabular">{c.clicks ? c.clicks.toLocaleString() : "—"}</TableCell>
                <TableCell className="text-right text-[13px] tabular">{c.enquiries}</TableCell>
                <TableCell className={cn("text-right text-[13px] font-medium tabular")}>{c.deals}</TableCell>
                <TableCell className="text-right text-[13px] text-zinc-600">{formatDate(c.startedAt, { month: "short", day: "numeric" })}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {editing && (
        <CampaignDialog
          key={editing === "new" ? "new" : editing.id}
          open
          onOpenChange={(o) => !o && setEditing(null)}
          campaign={editing === "new" ? undefined : editing}
        />
      )}
    </div>
  );
}
