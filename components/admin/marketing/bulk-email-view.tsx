"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, Eye, FilterX, Loader2, Mail, RotateCcw, Send, SendHorizonal, Users, X } from "lucide-react";
import { toast } from "sonner";
import { READINESS, STAGES } from "@/lib/admin/sales";
import { saveCampaign } from "@/lib/admin/sales-actions";
import type { BulkEmailData } from "@/lib/admin/bulk-data";
import { cancelBroadcast, createBroadcast, previewBulk, sendBulkTest, sendNextBatch, type BulkDraft } from "@/lib/admin/bulk-actions";
import { STATUS_LABEL, type EnquiryStatus } from "@/lib/enquiries/types";
import {
  BULK_LIMITS,
  BULK_PLACEHOLDERS,
  EMPTY_FILTERS,
  SOURCE_LABEL,
  activeFilterCount,
  facets,
  matches,
  type AudienceFilters,
  type AudienceSource,
} from "@/lib/marketing/audience";
import { cn, formatDate, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { Select } from "@/components/admin/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Textarea } from "@/components/admin/ui/textarea";
import { Tooltip } from "@/components/admin/ui/tooltip";
import { Field, useLeaveWarning } from "@/components/admin/content/form";
import { useSales } from "@/components/admin/sales/shared";
import { Choice, FilterChips } from "./chips";

type Compose = { name: string; subject: string; body: string; campaignId: string };
const BLANK: Compose = { name: "", subject: "", body: "Hi {firstName},\n\n\n\nBest regards,\nFernGrid Energy", campaignId: "" };
const SHOW = 60;

const stageLabel = (id: string) => STAGES.find((s) => s.id === id)?.label ?? id;
const readinessLabel = (id: string) => (READINESS as Record<string, { label: string }>)[id]?.label ?? id;
const statusLabel = (s: string) => STATUS_LABEL[s as EnquiryStatus] ?? s;
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/**
 * Bulk email: pick people with filters built from the data that exists
 * (sources, sign-up lists, forms, interests, answers, CRM fields…), see the
 * live count and who's in, write the email with {placeholders}, preview, test
 * and send. Sending respects the daily limit; the rest go out day by day.
 */
export function BulkEmailView({ data, onOpenAudience }: { data: BulkEmailData; onOpenAudience: () => void }) {
  const sales = useSales();
  const [filters, setFilters] = useState<AudienceFilters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<Compose>(BLANK);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState<{ subject: string; html: string; to: string } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [pending, start] = useTransition();
  const [testing, startTest] = useTransition();
  const [previewing, startPreview] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  useLeaveWarning(draft.subject.trim() !== "" || draft.body.trim() !== BLANK.body.trim());

  const reachable = useMemo(() => data.audience.filter((m) => !m.unsubscribed), [data.audience]);
  const f = useMemo(() => facets(reachable), [reachable]);
  const matched = useMemo(() => data.audience.filter((m) => matches(m, filters)), [data.audience, filters]);
  const formName = useMemo(() => new Map(data.forms.map((x) => [x.id, x.name])), [data.forms]);
  const emailedBefore = reachable.some((m) => m.lastBulkAt);
  const unsubscribed = data.audience.length - reachable.length;
  const active = activeFilterCount(filters);
  const set = <K extends keyof AudienceFilters>(k: K, v: AudienceFilters[K]) => setFilters((x) => ({ ...x, [k]: v }));

  const left = Math.max(0, data.dailyLimit - data.sentToday);
  const later = Math.max(0, matched.length - left);
  const days = later ? Math.ceil(later / data.dailyLimit) : 0;

  const toSend = (): BulkDraft => ({ name: draft.name, subject: draft.subject, body: draft.body, filters, campaignId: draft.campaignId || null });
  const insert = (token: string) => {
    const el = bodyRef.current;
    const at = el?.selectionStart ?? draft.body.length;
    const end = el?.selectionEnd ?? at;
    setDraft((d) => ({ ...d, body: d.body.slice(0, at) + token + d.body.slice(end) }));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  };

  const missing = !draft.subject.trim() ? "Write a subject first." : draft.body.trim().length < 2 ? "Write a message first." : null;
  const sendBlock = !data.emailReady
    ? "Email isn't set up on the server yet."
    : missing
      ? missing
      : !matched.length
        ? "Nobody matches these filters."
        : !draft.name.trim()
          ? "Give it a name (only you see it), e.g. “December newsletter”."
          : null;

  const openPreview = () =>
    startPreview(async () => {
      const res = await previewBulk(toSend());
      if (!res.ok || !res.data) return void toast.error("Preview failed", { description: res.ok ? undefined : res.error });
      setPreview(res.data);
    });
  const sendTest = () =>
    startTest(async () => {
      const res = await sendBulkTest(toSend());
      if (!res.ok) return void toast.error("Test not sent", { description: res.error });
      toast.success(`Test sent to ${res.data?.to}`, { description: "Filled in for the first person on the list. Check that inbox (and spam)." });
    });
  const send = () =>
    start(async () => {
      const res = await createBroadcast(toSend());
      if (!res.ok || !res.data) return void toast.error("Not sent", { description: res.ok ? undefined : res.error });
      const { total, report } = res.data;
      const c = sales.campaigns.find((x) => x.id === draft.campaignId);
      if (c) saveCampaign({ ...c, reached: c.reached + total });
      setConfirming(false);
      setDraft(BLANK);
      if (report.error && !report.sent)
        toast.error("Queued, but sending failed", { description: `${report.error} The ${plural(total, "email")} stay queued; try “Send next batch” later.` });
      else
        toast.success(`Sent ${plural(report.sent, "email")}`, {
          description: report.queued ? `${plural(report.queued, "more")} queued: they go out automatically each day within the limit.` : "Everyone on the list has been emailed.",
        });
    });

  return (
    <div className="flex flex-col gap-5">
      {!data.emailReady && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          Email isn&apos;t set up on the server yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to its environment to send.
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        {/* ---- filters ---- */}
        <Card className="flex flex-col gap-4 p-4 xl:sticky xl:top-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold">Who gets it</h3>
              <p className="text-[12px] text-muted-foreground">Only filters with data are shown. Values in a filter mean “any of”; different filters must all match.</p>
            </div>
            {active > 0 && (
              <Button variant="ghost" size="xs" onClick={() => setFilters((x) => ({ ...EMPTY_FILTERS, exclude: x.exclude }))}>
                <FilterX /> Clear {active}
              </Button>
            )}
          </div>

          <Input placeholder="Search name, email, company…" value={filters.search} onChange={(e) => set("search", e.target.value)} aria-label="Search the audience" />

          <FilterChips
            label="Where they came from"
            options={f.sources}
            value={filters.sources}
            onChange={(v) => set("sources", v)}
            labelOf={(v) => SOURCE_LABEL[v as AudienceSource] ?? v}
          />
          <FilterChips label="Signed up for (list / campaign)" options={f.lists} value={filters.lists} onChange={(v) => set("lists", v)} />
          <FilterChips label="Form they sent" options={f.forms} value={filters.forms} onChange={(v) => set("forms", v)} labelOf={(v) => formName.get(v) ?? v} />
          <FilterChips label="Interested in" options={f.interests} value={filters.interests} onChange={(v) => set("interests", v)} />
          <FilterChips label="Enquiry status" options={f.statuses} value={filters.statuses} onChange={(v) => set("statuses", v)} labelOf={statusLabel} />

          {f.answers.length > 0 && (
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-muted-foreground">Answer to a form question</p>
              <Select
                value={filters.answer?.label ?? ""}
                onValueChange={(label) => set("answer", label ? { label, values: [] } : null)}
                placeholder="Choose a question"
                aria-label="Form question"
              >
                <option value="">Any answer</option>
                {f.answers.map((q) => (
                  <option key={q.label} value={q.label}>
                    {q.label}
                  </option>
                ))}
              </Select>
              {filters.answer && (
                <FilterChips
                  label="Answered"
                  options={f.answers.find((q) => q.label === filters.answer?.label)?.values ?? []}
                  value={filters.answer.values}
                  onChange={(values) => set("answer", { label: filters.answer!.label, values })}
                />
              )}
            </div>
          )}

          {f.hasCrm && (
            <div className="space-y-4 border-t border-border pt-4">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">From the CRM</p>
              <FilterChips label="Region" options={f.regions} value={filters.regions} onChange={(v) => set("regions", v)} />
              <FilterChips label="Deal stage" options={f.dealStages} value={filters.dealStages} onChange={(v) => set("dealStages", v)} labelOf={stageLabel} />
              <FilterChips label="Readiness" options={f.readiness} value={filters.readiness} onChange={(v) => set("readiness", v)} labelOf={readinessLabel} />
              <FilterChips label="Fuel mix" options={f.fuels} value={filters.fuels} onChange={(v) => set("fuels", v)} />
              <FilterChips label="Contact role" options={f.roles} value={filters.roles} onChange={(v) => set("roles", v)} />
              {f.hasPeak && (
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-muted-foreground">Peak load (MW)</p>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={0}
                      placeholder="From"
                      value={filters.peakMin ?? ""}
                      onChange={(e) => set("peakMin", e.target.value === "" ? null : Number(e.target.value))}
                      aria-label="Peak load from"
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      type="number"
                      min={0}
                      placeholder="To"
                      value={filters.peakMax ?? ""}
                      onChange={(e) => set("peakMax", e.target.value === "" ? null : Number(e.target.value))}
                      aria-label="Peak load to"
                    />
                  </div>
                </div>
              )}
              <Choice
                label="Booked a meeting"
                value={filters.booked}
                onChange={(v) => set("booked", v)}
                options={[
                  { value: "any", label: "Any" },
                  { value: "yes", label: "Yes" },
                  { value: "no", label: "No" },
                ]}
              />
              <Choice
                label="Questionnaire"
                value={filters.questionnaire}
                onChange={(v) => set("questionnaire", v)}
                options={[
                  { value: "any", label: "Any" },
                  { value: "returned", label: "Returned" },
                  { value: "sent", label: "Sent, not back" },
                  { value: "none", label: "Never sent" },
                ]}
              />
            </div>
          )}

          <div className="space-y-4 border-t border-border pt-4">
            <div className="space-y-1.5">
              <p className="text-[12px] font-medium text-muted-foreground">First heard from them</p>
              <div className="flex items-center gap-2">
                <Input type="date" value={filters.since ?? ""} onChange={(e) => set("since", e.target.value || null)} aria-label="From date" />
                <span className="text-muted-foreground">–</span>
                <Input type="date" value={filters.until ?? ""} onChange={(e) => set("until", e.target.value || null)} aria-label="To date" />
              </div>
            </div>
            {emailedBefore && (
              <Choice
                label="Leave out people bulk-emailed in the last"
                value={String(filters.skipEmailedDays ?? 0)}
                onChange={(v) => set("skipEmailedDays", v === "0" ? null : Number(v))}
                options={[
                  { value: "0", label: "Off" },
                  { value: "3", label: "3 days" },
                  { value: "7", label: "7 days" },
                  { value: "30", label: "30 days" },
                ]}
              />
            )}
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-5">
          {/* ---- recipients ---- */}
          <Card className="p-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-muted-foreground">Recipients</p>
                <p className="text-3xl font-semibold tabular-nums tracking-tight">
                  {matched.length.toLocaleString()} <span className="text-base font-normal text-muted-foreground">of {reachable.length.toLocaleString()}</span>
                </p>
              </div>
              <div className="text-right text-[12px] text-muted-foreground">
                {unsubscribed > 0 && <p>{plural(unsubscribed, "person has", "people have")} unsubscribed and never get bulk email.</p>}
                {filters.exclude.length > 0 && (
                  <p>
                    {plural(filters.exclude.length, "person")} taken out by hand ·{" "}
                    <button type="button" className="font-medium text-primary hover:underline" onClick={() => set("exclude", [])}>
                      put back
                    </button>
                  </p>
                )}
              </div>
            </div>
            {reachable.length === 0 ? (
              <div className="mt-3 rounded-lg border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">
                Nobody to email yet. People appear here when they send a form, sign up, or are added to the CRM.{" "}
                <button type="button" className="font-medium text-primary hover:underline" onClick={onOpenAudience}>
                  Add or import people
                </button>
              </div>
            ) : (
              <ul className="mt-3 max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                {matched.slice(0, showAll ? 2000 : SHOW).map((m) => (
                  <li key={m.email} className="group flex items-center gap-3 px-3 py-2 text-[13px]">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {`${m.firstName} ${m.lastName}`.trim() || m.email}
                        {m.company && <span className="font-normal text-muted-foreground"> · {m.company}</span>}
                      </p>
                      <p className="truncate text-[12px] text-muted-foreground">{m.email}</p>
                    </div>
                    <div className="hidden shrink-0 gap-1 sm:flex">
                      {m.sources.map((s) => (
                        <Badge key={s} variant={s === "signup" ? "success" : s === "crm" ? "violet" : "secondary"}>
                          {SOURCE_LABEL[s]}
                        </Badge>
                      ))}
                    </div>
                    <Tooltip content="Leave this person out">
                      <button
                        type="button"
                        aria-label={`Leave out ${m.email}`}
                        onClick={() => set("exclude", [...filters.exclude, m.email])}
                        className="rounded p-1 text-muted-foreground opacity-60 hover:bg-muted hover:text-foreground group-hover:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    </Tooltip>
                  </li>
                ))}
                {!matched.length && <li className="px-3 py-6 text-center text-[13px] text-muted-foreground">Nobody matches these filters.</li>}
                {matched.length > SHOW && (
                  <li className="px-3 py-2 text-center">
                    <button type="button" className="text-[12px] font-medium text-primary hover:underline" onClick={() => setShowAll((s) => !s)}>
                      {showAll ? "Show fewer" : `Show all ${matched.length.toLocaleString()}`}
                    </button>
                  </li>
                )}
              </ul>
            )}
          </Card>

          {/* ---- composer ---- */}
          <Card className="flex flex-col gap-4 p-4">
            <div>
              <h3 className="text-[15px] font-semibold">The email</h3>
              <p className="text-[12px] text-muted-foreground">
                Sent in your email design, one by one (nobody sees the other addresses), with an unsubscribe link. Replies come to the team inbox.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" hint="Only you see this, in the history below." htmlFor="bulk-name">
                <Input
                  id="bulk-name"
                  value={draft.name}
                  maxLength={BULK_LIMITS.name}
                  placeholder="December newsletter"
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                />
              </Field>
              <Field label="Campaign" hint={sales.campaigns.length ? "Adds the number sent to the campaign's reach." : "Optional. Create campaigns in the Overview tab."}>
                <Select value={draft.campaignId} onValueChange={(v) => setDraft((d) => ({ ...d, campaignId: v }))} aria-label="Campaign">
                  <option value="">No campaign</option>
                  {sales.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Subject" htmlFor="bulk-subject" hint={`${draft.subject.length}/${BULK_LIMITS.subject}`}>
              <Input
                id="bulk-subject"
                value={draft.subject}
                maxLength={BULK_LIMITS.subject}
                placeholder="FEST update: what's new this month"
                onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
              />
            </Field>
            <Field
              label="Message"
              htmlFor="bulk-body"
              hint="Plain text: a blank line starts a new paragraph. “{firstName}” becomes “there” when we don't know the name."
              aside={
                <div className="flex flex-wrap justify-end gap-1">
                  {BULK_PLACEHOLDERS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => insert(p)}
                      className="rounded border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 hover:bg-muted"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              }
            >
              <Textarea
                id="bulk-body"
                ref={bodyRef}
                rows={12}
                value={draft.body}
                maxLength={BULK_LIMITS.body}
                onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={openPreview} disabled={previewing}>
                  {previewing ? <Loader2 className="animate-spin" /> : <Eye />} Preview
                </Button>
                <Button variant="outline" onClick={sendTest} disabled={testing || !!missing || !data.emailReady} title={missing ?? `Sends it to ${data.adminEmail}`}>
                  {testing ? <Loader2 className="animate-spin" /> : <Mail />} Send me a test
                </Button>
                {(draft.subject || draft.body !== BLANK.body) && (
                  <Button variant="ghost" onClick={() => setDraft(BLANK)}>
                    <RotateCcw /> Start over
                  </Button>
                )}
              </div>
              {sendBlock ? (
                <Tooltip content={sendBlock}>
                  <span tabIndex={0} className="inline-flex">
                    <Button disabled>
                      <Send /> Send to {plural(matched.length, "person", "people")}
                    </Button>
                  </span>
                </Tooltip>
              ) : (
                <Button onClick={() => setConfirming(true)}>
                  <Send /> Send to {plural(matched.length, "person", "people")}
                </Button>
              )}
            </div>
            <p className="text-[12px] text-muted-foreground">
              Daily limit: {data.sentToday.toLocaleString()} of {data.dailyLimit.toLocaleString()} bulk emails sent in the last 24 hours ({left.toLocaleString()} left).
            </p>
          </Card>
        </div>
      </div>

      <History data={data} left={left} />

      {/* ---- preview ---- */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{preview?.subject}</DialogTitle>
            <DialogDescription>As {preview?.to} will see it (filled in for the first person on the list).</DialogDescription>
          </DialogHeader>
          {preview && <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="h-[65vh] w-full rounded-lg border border-border bg-white" />}
        </DialogContent>
      </Dialog>

      {/* ---- confirm ---- */}
      <Dialog open={confirming} onOpenChange={(o) => !pending && setConfirming(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send to {plural(matched.length, "person", "people")}?</DialogTitle>
            <DialogDescription>“{draft.subject}”. This can&apos;t be unsent.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-[13px]">
            <p className="flex items-center gap-2">
              <SendHorizonal className="size-4 text-emerald-600" />
              {plural(Math.min(left, matched.length), "email")} go{Math.min(left, matched.length) === 1 ? "es" : ""} out now.
            </p>
            {later > 0 && (
              <p className="flex items-start gap-2 text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  The other {plural(later, "email")} wait for the daily limit ({data.dailyLimit.toLocaleString()} a day) and go out automatically over about {plural(days, "day")}.
                  You can stop them any time.
                </span>
              </p>
            )}
            <p className="flex items-center gap-2 text-muted-foreground">
              <Users className="size-4" /> Unsubscribed people are always left out.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={send} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : <Send />} Send now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Past and in-progress bulk emails, with progress, "Send next batch" and "Stop". */
function History({ data, left }: { data: BulkEmailData; left: number }) {
  const sales = useSales();
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const run = (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    start(async () => {
      await fn();
      setBusy(null);
    });
  };
  const next = (id: string) =>
    run(`next-${id}`, async () => {
      const res = await sendNextBatch(id);
      if (!res.ok || !res.data) return void toast.error("Not sent", { description: res.ok ? undefined : res.error });
      const r = res.data;
      if (r.error && !r.sent) toast.error("Sending failed", { description: r.error });
      else toast.success(`Sent ${plural(r.sent, "email")}`, { description: r.queued ? `${plural(r.queued, "more")} still queued.` : "All done." });
    });
  const stop = (id: string) =>
    run(`stop-${id}`, async () => {
      const res = await cancelBroadcast(id);
      if (!res.ok) return void toast.error("Couldn't stop it", { description: res.error });
      toast.success("Stopped", { description: "Nobody else on the list will get it." });
    });

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>Sent bulk emails</CardTitle>
        <CardDescription>Queued emails go out automatically once a day within the limit. “Send next batch” sends more now if the limit allows.</CardDescription>
      </CardHeader>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Progress</TableHead>
            <TableHead className="hidden md:table-cell">Campaign</TableHead>
            <TableHead className="hidden md:table-cell">Started</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {!data.broadcasts.length && (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-[13px] text-muted-foreground">
                Nothing sent yet.
              </TableCell>
            </TableRow>
          )}
          {data.broadcasts.map((b) => {
            const pct = b.total ? Math.round((b.sent / b.total) * 100) : 0;
            const live = b.status === "sending" && b.queued > 0;
            return (
              <TableRow key={b.id}>
                <TableCell className="max-w-[280px]">
                  <p className="truncate font-medium">{b.name}</p>
                  <p className="truncate text-[12px] text-muted-foreground">{b.subject}</p>
                </TableCell>
                <TableCell className="min-w-[180px]">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className={cn("h-full rounded-full", b.status === "cancelled" ? "bg-zinc-400" : "bg-emerald-500")} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">
                      {b.sent}/{b.total}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {b.status === "sent" && <Badge variant="success">Sent</Badge>}
                    {b.status === "cancelled" && <Badge variant="secondary">Stopped</Badge>}
                    {live && <Badge variant="warning">{b.queued} queued</Badge>}
                    {b.failed > 0 && <Badge variant="danger">{b.failed} failed</Badge>}
                  </div>
                </TableCell>
                <TableCell className="hidden text-[13px] md:table-cell">
                  {sales.campaigns.find((c) => c.id === b.campaignId)?.name ?? <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="hidden text-[13px] md:table-cell">
                  <span title={formatDate(b.createdAt)}>{relativeTime(b.createdAt)}</span>
                  {b.createdByEmail && <p className="truncate text-[12px] text-muted-foreground">{b.createdByEmail}</p>}
                </TableCell>
                <TableCell className="text-right">
                  {live && (
                    <div className="flex justify-end gap-1.5">
                      <Button
                        size="xs"
                        variant="outline"
                        disabled={!!busy || left === 0}
                        title={left === 0 ? "Today's limit is used up; the rest go out automatically." : undefined}
                        onClick={() => next(b.id)}
                      >
                        {busy === `next-${b.id}` ? <Loader2 className="animate-spin" /> : <SendHorizonal />} Send next batch
                      </Button>
                      <Button size="xs" variant="ghost" disabled={!!busy} onClick={() => stop(b.id)}>
                        {busy === `stop-${b.id}` ? <Loader2 className="animate-spin" /> : <X />} Stop
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
