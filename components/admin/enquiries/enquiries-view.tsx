"use client";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Archive, ArrowDownWideNarrow, CalendarClock, Check, ChevronDown, Download, Inbox, Kanban, List, RotateCcw, Search, X } from "lucide-react";
import { toast } from "sonner";
import { ENQUIRY_STATUSES, STATUS_LABEL, fullName, interestList, interestShort, type EnquiryRecord, type EnquiryStatus } from "@/lib/enquiries/types";
import { dueOf, followUpPreset, urgencyOf, urgentFirst } from "@/lib/enquiries/deadline";
import { setEnquiryFollowUp, setEnquiryStatus } from "@/lib/admin/enquiry-actions";
import { cn, formatDateTime, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin/ui/dropdown-menu";
import { Input } from "@/components/admin/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Tooltip } from "@/components/admin/ui/tooltip";
import { Avatar } from "@/components/admin/shared/avatar";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { PageHeader } from "@/components/admin/shared/page-header";
import { EnquiryBoard } from "./board";
import { DeadlineChip, useNow } from "./deadline";
import { EnquirySheet } from "./enquiry-sheet";
import { SWIPE_THRESHOLD, useSwipe } from "./gestures";
import { StatusBadge } from "./status";
import type { EmailTemplate } from "@/lib/email/settings";

type StatusFilter = "all" | EnquiryStatus;
type Patch = Partial<Pick<EnquiryRecord, "status" | "followUpAt">>;

function toCsv(rows: EnquiryRecord[]) {
  // Leading = + - @ would make a spreadsheet run the cell as a formula.
  const esc = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const head = [
    "Received",
    "Status",
    "First name",
    "Last name",
    "Email",
    "Phone",
    "Company",
    "Interested in",
    "Message",
    "Other answers",
    "Internal notes",
    "Follow up",
    "Sent from",
    "Emailed",
  ];
  const body = rows.map((e) =>
    [
      formatDateTime(e.createdAt),
      STATUS_LABEL[e.status],
      e.firstName,
      e.lastName,
      e.email,
      e.phone ?? "",
      e.company ?? "",
      e.interests.join("; "),
      e.message ?? "",
      e.answers.map((a) => `${a.label}: ${a.value.replace(/\n/g, ", ")}`).join("; "),
      e.notes ?? "",
      e.followUpAt ? formatDateTime(e.followUpAt) : "",
      e.sourcePage ?? "",
      e.emailSent ? "Yes" : "No",
    ]
      .map((v) => esc(String(v)))
      .join(","),
  );
  return [head.map(esc).join(","), ...body].join("\r\n");
}

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function EnquiriesView({ enquiries, templates, forms }: { enquiries: EnquiryRecord[]; templates: EmailTemplate[]; forms: { id: string; name: string }[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const now = useNow();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Changes show at once; the server's data takes over when the save returns (the actions call refresh()).
  const [items, applyPatch] = useOptimistic(enquiries, (list: EnquiryRecord[], p: { id: string; patch: Patch }) => list.map((e) => (e.id === p.id ? { ...e, ...p.patch } : e)));

  const statusParam = params.get("status");
  const status: StatusFilter = ENQUIRY_STATUSES.includes(statusParam as EnquiryStatus) ? (statusParam as EnquiryStatus) : "all";
  const view = params.get("view") === "board" ? "board" : "list";
  const dueOnly = params.get("due") === "1";
  const urgent = params.get("sort") === "urgent";
  const openId = params.get("enquiry");
  // The built-in options first, then any added on the Forms page since.
  const interests = useMemo(() => interestList(enquiries), [enquiries]);
  const interestParam = params.get("interest");
  const interest = interestParam !== null && interests[Number(interestParam)] ? interests[Number(interestParam)] : null;
  const formNames = useMemo(() => {
    const m = new Map(forms.map((f) => [f.id, f.name]));
    if (!m.has("contact")) m.set("contact", "Contact form");
    return m;
  }, [forms]);
  const formName = (id: string) => formNames.get(id) ?? id;
  const formIds = useMemo(() => [...new Set([...forms.map((f) => f.id), ...enquiries.map((e) => e.formId)])], [forms, enquiries]);
  const formParam = params.get("form");
  const formFilter = formParam && formIds.includes(formParam) ? formParam : null;

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  /** Saves a status or follow-up change. With `undo`, the toast offers to put it back. */
  function change(e: EnquiryRecord, patch: Patch, message?: string, undo = true) {
    const before: Patch = {};
    if (patch.status !== undefined) before.status = e.status;
    if (patch.followUpAt !== undefined) before.followUpAt = e.followUpAt;
    startTransition(async () => {
      applyPatch({ id: e.id, patch });
      let res: { ok: boolean; error?: string } = { ok: true };
      if (patch.status !== undefined) res = await setEnquiryStatus(e.id, patch.status);
      if (res.ok && patch.followUpAt !== undefined) res = await setEnquiryFollowUp(e.id, patch.followUpAt);
      if (!res.ok) {
        toast.error("Not saved", { description: res.error });
        return;
      }
      if (message)
        toast.success(message, {
          duration: 5000,
          action: undo
            ? {
                label: "Undo",
                onClick: () => change({ ...e, ...patch }, before, undefined, false),
              }
            : undefined,
        });
    });
  }
  const setStatus = (e: EnquiryRecord, s: EnquiryStatus) => e.status !== s && change(e, { status: s }, `${fullName(e)} → ${STATUS_LABEL[s]}`);
  const followUpTomorrow = (e: EnquiryRecord) => change(e, { followUpAt: followUpPreset("tomorrow") }, `Follow up with ${e.firstName} tomorrow, 9 AM`);

  const isDue = (e: EnquiryRecord) => {
    const d = dueOf(e);
    return !!d && ["overdue", "today"].includes(urgencyOf(d.at, now));
  };

  const counts = useMemo(
    () => ({
      all: items.length,
      new: items.filter((e) => e.status === "new").length,
      contacted: items.filter((e) => e.status === "contacted").length,
      closed: items.filter((e) => e.status === "closed").length,
    }),
    [items],
  );
  const dueCount = items.filter(isDue).length;
  const overdueCount = items.filter((e) => {
    const d = dueOf(e);
    return d && Date.parse(d.at) <= now;
  }).length;

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = items.filter(
      (e) =>
        (view === "board" || status === "all" || e.status === status) &&
        (interest === null || e.interests.includes(interest)) &&
        (formFilter === null || e.formId === formFilter) &&
        (!dueOnly || isDue(e)) &&
        (!term || [fullName(e), e.email, e.company ?? "", e.message ?? "", e.notes ?? "", ...e.answers.map((a) => a.value)].some((s) => s.toLowerCase().includes(term))),
    );
    return urgent ? [...list].sort(urgentFirst) : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isDue depends on `now`, listed below
  }, [items, q, status, interest, formFilter, dueOnly, urgent, view, now]);

  const open = items.find((e) => e.id === openId) ?? null;
  const filtersOn = !!(q || interest !== null || formFilter !== null || dueOnly || status !== "all");

  // Keyboard: J/K or ↓/↑ to move, Enter to open, C contacted, E close, N back to new, F follow up tomorrow.
  const rowsRef = useRef(filtered);
  useEffect(() => {
    rowsRef.current = filtered;
  });
  const changeRef = useRef({ setStatus, followUpTomorrow, setParam });
  useEffect(() => {
    changeRef.current = { setStatus, followUpTomorrow, setParam };
  });
  useEffect(() => {
    if (view !== "list" || openId) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey || isTyping(ev.target) || document.querySelector("[role=dialog]")) return;
      const rows = rowsRef.current;
      if (!rows.length) return;
      const i = rows.findIndex((r) => r.id === cursor);
      const at = (n: number) => {
        const r = rows[Math.max(0, Math.min(rows.length - 1, n))];
        setCursor(r.id);
        document.getElementById(`enq-${r.id}`)?.scrollIntoView({ block: "nearest" });
      };
      const cur = i >= 0 ? rows[i] : undefined;
      const k = ev.key.toLowerCase();
      if (k === "j" || ev.key === "ArrowDown") at(i + 1);
      else if (k === "k" || ev.key === "ArrowUp") at(i < 0 ? 0 : i - 1);
      else if (cur && (ev.key === "Enter" || k === "o")) changeRef.current.setParam("enquiry", cur.id);
      else if (cur && k === "c") changeRef.current.setStatus(cur, "contacted");
      else if (cur && k === "e") changeRef.current.setStatus(cur, "closed");
      else if (cur && k === "n") changeRef.current.setStatus(cur, "new");
      else if (cur && k === "f") changeRef.current.followUpTomorrow(cur);
      else return;
      ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, openId, cursor]);

  function exportCsv() {
    // BOM so Excel reads the file as UTF-8.
    const blob = new Blob(["﻿", toCsv(filtered)], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ferngrid-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success(`Exported ${filtered.length} ${filtered.length === 1 ? "enquiry" : "enquiries"}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Enquiries"
        description={`${items.length} ${items.length === 1 ? "enquiry" : "enquiries"} from the website contact form · ${counts.new} new${overdueCount ? ` · ${overdueCount} overdue` : ""}`}
        actions={
          <>
            <div role="group" aria-label="View" className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-card p-1">
              {(
                [
                  ["list", List, "List"],
                  ["board", Kanban, "Board"],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setParam("view", v === "list" ? null : v)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors [&_svg]:size-4",
                    view === v ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon /> {label}
                </button>
              ))}
            </div>
            <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}>
              <Download /> Export CSV
            </Button>
          </>
        }
        className="mb-0"
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        {view === "list" && (
          <div role="group" aria-label="Status" className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-border bg-card p-1">
            {(["all", ...ENQUIRY_STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setParam("status", s === "all" ? null : s)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors",
                  status === s ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s === "all" ? "All" : STATUS_LABEL[s]}
                <span className={cn("text-[11px] tabular", status === s ? "text-zinc-300" : "text-zinc-400")}>{counts[s]}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            aria-pressed={dueOnly}
            onClick={() => setParam("due", dueOnly ? null : "1")}
            className={cn("h-10 rounded-xl", dueOnly && "border-red-300 bg-red-50 text-red-700 hover:bg-red-50")}
          >
            <CalendarClock /> Due now
            <span className={cn("rounded-md px-1.5 text-[11px] tabular", dueCount ? "bg-red-600 text-white" : "bg-zinc-100 text-zinc-500")}>{dueCount}</span>
          </Button>

          {view === "list" && (
            <Button variant="outline" aria-pressed={urgent} onClick={() => setParam("sort", urgent ? null : "urgent")} className={cn("h-10 rounded-xl", urgent && "border-dark")}>
              <ArrowDownWideNarrow /> {urgent ? "Most urgent first" : "Newest first"}
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-10 w-fit rounded-xl">
                {interest === null ? "All interests" : interestShort(interest)}
                <ChevronDown className="text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-80">
              <DropdownMenuLabel>Interested in</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => setParam("interest", null)}>All interests</DropdownMenuItem>
              <DropdownMenuSeparator />
              {interests.map((label, i) => (
                <DropdownMenuItem key={label} onSelect={() => setParam("interest", String(i))} className="items-start">
                  <span className={cn("leading-snug", interest === label && "font-medium")}>{label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {formIds.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 w-fit rounded-xl">
                  {formFilter === null ? "All forms" : formName(formFilter)}
                  <ChevronDown className="text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuLabel>Sent through</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setParam("form", null)}>All forms</DropdownMenuItem>
                <DropdownMenuSeparator />
                {formIds.map((id) => (
                  <DropdownMenuItem key={id} onSelect={() => setParam("form", id)} className={cn(formFilter === id && "font-medium")}>
                    {formName(id)}
                    <span className="ml-auto text-[11px] text-muted-foreground tabular">{items.filter((e) => e.formId === id).length}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="relative lg:ml-auto lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, company, email, notes…"
            className="h-10 rounded-xl pl-9"
            aria-label="Search enquiries"
          />
          {q && (
            <button
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              onClick={() => setQ("")}
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState icon={Inbox} title="No enquiries yet" description="Messages sent through the contact form on /contact appear here." className="m-5" />
        </Card>
      ) : view === "board" ? (
        <>
          <EnquiryBoard enquiries={filtered} now={now} onOpen={(id) => setParam("enquiry", id)} onMove={(e, to) => setStatus(e, to)} />
          <p className="text-[12px] text-muted-foreground">
            Drag a card to another column to change its status. On a phone, press and hold the card first. With a keyboard, focus a card and press ← or →.
          </p>
        </>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={Inbox}
            title={dueOnly && !filtersOn ? "Nothing due" : "No enquiries match"}
            description={dueOnly ? "No reply or follow-up is due today. Nice." : "Try another status, interest or search."}
            className="m-5"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQ("");
                  router.replace(pathname, { scroll: false });
                }}
              >
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Interested in</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Next deadline</TableHead>
                  <TableHead className="text-right">Received</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((e) => (
                  <EnquiryRow
                    key={e.id}
                    e={e}
                    formName={e.formId === "contact" ? undefined : formName(e.formId)}
                    now={now}
                    active={cursor === e.id}
                    onOpen={() => {
                      setCursor(e.id);
                      setParam("enquiry", e.id);
                    }}
                    onStatus={(s) => setStatus(e, s)}
                    onFollowUp={() => followUpTomorrow(e)}
                  />
                ))}
              </TableBody>
            </Table>
          </Card>
          <p className="text-[12px] text-muted-foreground">
            <span className="lg:hidden">Swipe a row right to mark it contacted, left to close it. </span>
            <span className="hidden lg:inline">
              Shortcuts: <Kbd>J</Kbd>/<Kbd>K</Kbd> move · <Kbd>Enter</Kbd> open · <Kbd>C</Kbd> contacted · <Kbd>E</Kbd> close · <Kbd>N</Kbd> back to new · <Kbd>F</Kbd> follow up
              tomorrow
            </span>
          </p>
        </>
      )}

      <EnquirySheet
        key={open?.id ?? "none"}
        enquiry={open}
        formName={open ? formName(open.formId) : undefined}
        templates={templates}
        now={now}
        onClose={() => setParam("enquiry", null)}
        onStatus={(s) => open && change(open, { status: s }, `Marked ${STATUS_LABEL[s].toLowerCase()}`, false)}
        onFollowUp={(at) => open && change(open, { followUpAt: at }, at ? `Follow-up set for ${formatDateTime(at)}` : "Follow-up cleared", false)}
      />
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-border bg-zinc-50 px-1 font-sans text-[11px] text-zinc-700">{children}</kbd>;
}

/** One list row: tap to open; swipe right = contacted, left = closed (touch); hover buttons (mouse). */
function EnquiryRow({
  e,
  formName,
  now,
  active,
  onOpen,
  onStatus,
  onFollowUp,
}: {
  e: EnquiryRecord;
  /** Set for enquiries from a form other than the contact form. */
  formName?: string;
  now: number;
  active: boolean;
  onOpen: () => void;
  onStatus: (s: EnquiryStatus) => void;
  onFollowUp: () => void;
}) {
  const swipe = useSwipe((dir) => onStatus(dir === "right" ? "contacted" : "closed"));
  const dx = swipe.dx;
  const armed = Math.abs(dx) >= SWIPE_THRESHOLD;
  const tint = dx > 0 ? `rgba(16,185,129,${Math.min(0.28, dx / 320)})` : dx < 0 ? `rgba(113,113,122,${Math.min(0.28, -dx / 320)})` : undefined;

  return (
    <TableRow
      id={`enq-${e.id}`}
      {...swipe.props}
      style={{
        ...swipe.props.style,
        transform: dx ? `translateX(${dx}px)` : undefined,
        background: tint,
        transition: dx ? "none" : "transform 160ms ease",
      }}
      className={cn(
        "group relative cursor-pointer",
        e.status === "new" && "bg-primary-soft/50 hover:bg-primary-soft",
        active && "outline outline-2 -outline-offset-2 outline-brand",
      )}
      onClick={onOpen}
    >
      <TableCell>
        <div className="flex items-center gap-2.5">
          <Avatar name={fullName(e)} size="md" />
          <div className="min-w-0 max-w-[260px]">
            <div className={cn("flex items-center gap-1.5 truncate text-[13px]", e.status === "new" ? "font-semibold" : "font-medium")}>
              {fullName(e)}
              {e.status === "new" && <span className="size-1.5 shrink-0 rounded-full bg-brand" />}
            </div>
            <div className="truncate text-[12px] text-muted-foreground">
              {dx !== 0 ? (
                <span className={cn("font-medium", armed ? "text-foreground" : "")}>
                  {dx > 0 ? (armed ? "Release: mark contacted" : "→ Contacted") : armed ? "Release: close" : "← Close"}
                </span>
              ) : (
                e.email
              )}
            </div>
          </div>
        </div>
      </TableCell>
      <TableCell className="max-w-[220px] truncate text-[13px]">{e.company ?? <span className="text-muted-foreground">Not given</span>}</TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-1">
          {formName && <Badge variant="violet">{formName}</Badge>}
          {e.interests.slice(0, 2).map((i) => (
            <Badge key={i} variant="outline">
              {interestShort(i)}
            </Badge>
          ))}
          {e.interests.length > 2 && <span className="text-[12px] text-muted-foreground">+{e.interests.length - 2}</span>}
        </div>
      </TableCell>
      <TableCell>
        <StatusBadge status={e.status} />
      </TableCell>
      <TableCell>
        <DeadlineChip enquiry={e} now={now} />
      </TableCell>
      <TableCell className="relative whitespace-nowrap text-right text-[13px] text-zinc-600 tabular" title={formatDateTime(e.createdAt)}>
        <span className="group-hover:invisible group-focus-within:invisible">{relativeTime(e.createdAt)}</span>
        <div className="invisible absolute inset-y-0 right-2 flex items-center gap-0.5 group-hover:visible group-focus-within:visible" onClick={(ev) => ev.stopPropagation()}>
          {e.status === "closed" ? (
            <RowAction label="Reopen (N)" onClick={() => onStatus("new")}>
              <RotateCcw />
            </RowAction>
          ) : (
            <>
              {e.status === "new" && (
                <RowAction label="Mark contacted (C)" onClick={() => onStatus("contacted")}>
                  <Check />
                </RowAction>
              )}
              <RowAction label="Follow up tomorrow (F)" onClick={onFollowUp}>
                <CalendarClock />
              </RowAction>
              <RowAction label="Close (E)" onClick={() => onStatus("closed")}>
                <Archive />
              </RowAction>
            </>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

function RowAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="flex size-8 items-center justify-center rounded-lg border border-border bg-card text-zinc-600 shadow-xs transition-colors hover:bg-zinc-50 hover:text-foreground [&_svg]:size-4"
      >
        {children}
      </button>
    </Tooltip>
  );
}
