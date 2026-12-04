"use client";
import { useMemo, useState, useTransition } from "react";
import { BellOff, BellRing, Download, Loader2, MoreHorizontal, Trash2, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { BulkEmailData } from "@/lib/admin/bulk-data";
import { removeSubscriber, saveSubscribers, setUnsubscribed, type SubscriberInput } from "@/lib/admin/bulk-actions";
import { SOURCE_LABEL, type AudienceMember, type AudienceSource } from "@/lib/marketing/audience";
import { formatDate, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin/ui/dropdown-menu";
import { Input } from "@/components/admin/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { SegmentedList, SegmentedTrigger, Tabs } from "@/components/admin/ui/tabs";
import { Textarea } from "@/components/admin/ui/textarea";
import { Field } from "@/components/admin/content/form";
import { StatCard } from "@/components/admin/shared/stat-card";

type Show = "all" | AudienceSource | "unsubscribed";
const PAGE = 100;
const SOURCE_TONE: Record<AudienceSource, "success" | "violet" | "secondary"> = { signup: "success", crm: "violet", enquiry: "secondary" };

/** Everyone the panel has an address for: sign-ups, website enquiries and CRM contacts, merged by email. */
export function AudienceView({ data }: { data: BulkEmailData }) {
  const [show, setShow] = useState<Show>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [adding, setAdding] = useState<"one" | "import" | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const all = data.audience;
  const count = (s: Show) => all.filter((m) => (s === "all" ? !m.unsubscribed : s === "unsubscribed" ? m.unsubscribed : m.sources.includes(s))).length;

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter(
      (m) =>
        (show === "all" || (show === "unsubscribed" ? m.unsubscribed : m.sources.includes(show))) &&
        (!needle || [m.email, `${m.firstName} ${m.lastName}`, m.company, ...m.lists].some((s) => s.toLowerCase().includes(needle))),
    );
  }, [all, show, q]);

  const act = (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, done: string) => {
    setBusy(key);
    start(async () => {
      const res = await fn();
      setBusy(null);
      if (!res.ok) toast.error("Didn't work", { description: res.error });
      else toast.success(done);
    });
  };

  const exportCsv = () => {
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const lines = [
      ["Email", "First name", "Last name", "Company", "Sources", "Lists", "Unsubscribed", "First seen"].join(","),
      ...rows.map((m) =>
        [m.email, m.firstName, m.lastName, m.company, m.sources.map((s) => SOURCE_LABEL[s]).join("; "), m.lists.join("; "), m.unsubscribed ? "yes" : "", m.firstSeen.slice(0, 10)]
          .map(esc)
          .join(","),
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `audience-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="Can be emailed" value={count("all")} hint={`${all.length} addresses in all`} />
        <StatCard label="Signed up" value={count("signup")} hint="Through a form's sign-up box, or added here" />
        <StatCard label="Website enquiries" value={count("enquiry")} hint="Sent the contact form or another form" />
        <StatCard label="Unsubscribed" value={count("unsubscribed")} hint="Never get bulk email" />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Tabs value={show} onValueChange={(v) => (setShow(v as Show), setLimit(PAGE))}>
            <SegmentedList>
              <SegmentedTrigger value="all">All</SegmentedTrigger>
              <SegmentedTrigger value="signup">Signed up</SegmentedTrigger>
              <SegmentedTrigger value="enquiry">Enquiries</SegmentedTrigger>
              <SegmentedTrigger value="crm">CRM</SegmentedTrigger>
              <SegmentedTrigger value="unsubscribed">Unsubscribed</SegmentedTrigger>
            </SegmentedList>
          </Tabs>
          <Input className="h-8 w-full sm:w-60" placeholder="Search…" value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} aria-label="Search the audience" />
          <div className="ml-auto flex gap-2">
            <Button size="sm" variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download /> Export
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAdding("import")}>
              <Upload /> Import
            </Button>
            <Button size="sm" onClick={() => setAdding("one")}>
              <UserPlus /> Add person
            </Button>
          </div>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead className="hidden md:table-cell">From</TableHead>
              <TableHead className="hidden lg:table-cell">Lists</TableHead>
              <TableHead className="hidden lg:table-cell">Bulk email</TableHead>
              <TableHead className="hidden sm:table-cell">First seen</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-[13px] text-muted-foreground">
                  {all.length ? "Nobody here." : "No one yet. People appear when they send a form, tick a sign-up box, or are added to the CRM, or add them here."}
                </TableCell>
              </TableRow>
            )}
            {rows.slice(0, limit).map((m) => (
              <Row key={m.email} m={m} busy={busy} act={act} />
            ))}
          </TableBody>
        </Table>
        {rows.length > limit && (
          <div className="border-t border-border p-2 text-center">
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE * 5)}>
              Show more ({(rows.length - limit).toLocaleString()} left)
            </Button>
          </div>
        )}
      </Card>

      <AddDialog mode={adding} onClose={() => setAdding(null)} lists={[...new Set(all.flatMap((m) => m.lists))]} />
    </div>
  );
}

function Row({ m, busy, act }: { m: AudienceMember; busy: string | null; act: (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, done: string) => void }) {
  const name = `${m.firstName} ${m.lastName}`.trim();
  return (
    <TableRow className={m.unsubscribed ? "opacity-60" : undefined}>
      <TableCell className="max-w-[260px]">
        <p className="truncate font-medium">
          {name || m.email}
          {m.unsubscribed && (
            <Badge variant="danger" className="ml-2 align-middle">
              Unsubscribed
            </Badge>
          )}
        </p>
        <p className="truncate text-[12px] text-muted-foreground">
          {name ? m.email : ""}
          {m.company && `${name ? " · " : ""}${m.company}`}
        </p>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <div className="flex flex-wrap gap-1">
          {m.sources.map((s) => (
            <Badge key={s} variant={SOURCE_TONE[s]}>
              {SOURCE_LABEL[s]}
            </Badge>
          ))}
        </div>
      </TableCell>
      <TableCell className="hidden max-w-[200px] lg:table-cell">
        <div className="flex flex-wrap gap-1">
          {m.lists.map((l) => (
            <Badge key={l} variant="outline">
              {l}
            </Badge>
          ))}
          {!m.lists.length && <span className="text-muted-foreground">—</span>}
        </div>
      </TableCell>
      <TableCell className="hidden text-[13px] lg:table-cell">
        {m.bulkCount ? (
          <span title={m.lastBulkAt ? formatDate(m.lastBulkAt) : undefined}>
            {m.bulkCount}× · last {m.lastBulkAt ? relativeTime(m.lastBulkAt) : ""}
          </span>
        ) : (
          <span className="text-muted-foreground">Never</span>
        )}
      </TableCell>
      <TableCell className="hidden text-[13px] text-muted-foreground sm:table-cell">{formatDate(m.firstSeen)}</TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${m.email}`} disabled={busy === m.email}>
              {busy === m.email ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {m.unsubscribed ? (
              <DropdownMenuItem onSelect={() => act(m.email, () => setUnsubscribed(m.email, false), `${m.email} can get bulk email again`)}>
                <BellRing /> Subscribe again (they asked)
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => act(m.email, () => setUnsubscribed(m.email, true), `${m.email} won't get bulk email`)}>
                <BellOff /> Unsubscribe
              </DropdownMenuItem>
            )}
            {m.sources.includes("signup") && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem destructive onSelect={() => act(m.email, () => removeSubscriber(m.email), `${m.email} removed from the sign-up lists`)}>
                  <Trash2 /> Remove from sign-up lists
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

/* ---- adding people -------------------------------------------------------- */

/** Splits CSV text into rows (quotes, commas or semicolons or tabs). */
function parseCsv(text: string): string[][] {
  const delim = (text.split("\n")[0].match(/[;\t]/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? (text.includes("\t") ? "\t" : ";") : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delim) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) out.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) out.push(row);
  return out;
}

/** People from pasted CSV or a list of addresses. Finds the columns by their header (email, first/last name, company); without one, any cell that looks like an email. */
function peopleFrom(text: string): SubscriberInput[] {
  const rows = parseCsv(text.trim());
  if (!rows.length) return [];
  const head = rows[0].map((h) => h.toLowerCase());
  const col = (...names: RegExp[]) => head.findIndex((h) => names.some((n) => n.test(h)));
  const email = col(/e-?mail/);
  if (email < 0)
    return rows.flatMap((r) =>
      r
        .flatMap((c) => c.split(/[\s,;]+/))
        .filter((c) => c.includes("@"))
        .map((e) => ({ email: e })),
    );
  const first = col(/^first|first ?name|given/);
  const last = col(/^last|last ?name|surname|family/);
  const full = col(/^name$|full ?name/);
  const company = col(/company|organi[sz]ation|utility|employer/);
  return rows.slice(1).map((r) => {
    const [f, ...rest] = full >= 0 && first < 0 ? (r[full] ?? "").split(/\s+/) : [r[first] ?? ""];
    return { email: r[email] ?? "", firstName: f ?? "", lastName: last >= 0 ? (r[last] ?? "") : rest.join(" "), company: company >= 0 ? (r[company] ?? "") : "" };
  });
}

function AddDialog({ mode, onClose, lists }: { mode: "one" | "import" | null; onClose: () => void; lists: string[] }) {
  const [one, setOne] = useState({ email: "", firstName: "", lastName: "", company: "" });
  const [csv, setCsv] = useState("");
  const [list, setList] = useState("");
  const [consent, setConsent] = useState(false);
  const [pending, start] = useTransition();
  const people = mode === "import" ? peopleFrom(csv) : [one];
  const valid = people.filter((p) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email.trim())).length;

  const close = () => {
    if (pending) return;
    setOne({ email: "", firstName: "", lastName: "", company: "" });
    setCsv("");
    setConsent(false);
    onClose();
  };
  const save = () =>
    start(async () => {
      const res = await saveSubscribers(people, { lists: list.trim() ? [list.trim()] : [], source: mode === "import" ? "import" : "manual" });
      if (!res.ok || !res.data) return void toast.error("Not added", { description: res.ok ? undefined : res.error });
      toast.success(`Added ${res.data.added.toLocaleString()} ${res.data.added === 1 ? "person" : "people"}`, {
        description: res.data.invalid ? `${res.data.invalid} rows skipped (no valid email).` : list ? `On the “${list.trim()}” list.` : undefined,
      });
      setOne({ email: "", firstName: "", lastName: "", company: "" });
      setCsv("");
      setConsent(false);
      onClose();
    });
  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) return void toast.error("That file is too big", { description: "Up to 2 MB (about 5,000 people) at a time." });
    setCsv(await file.text());
  };

  return (
    <Dialog open={!!mode} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{mode === "import" ? "Import people" : "Add a person"}</DialogTitle>
          <DialogDescription>They join the audience as “Signed up”. Only add people who agreed to hear from FernGrid Energy.</DialogDescription>
        </DialogHeader>
        {mode === "import" ? (
          <div className="space-y-3">
            <Field
              label="CSV file or pasted list"
              hint={
                csv
                  ? `${valid.toLocaleString()} valid ${valid === 1 ? "address" : "addresses"} found`
                  : "Columns are found by their header: Email, First name, Last name (or Name), Company."
              }
            >
              <Input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => readFile(e.target.files?.[0])} />
              <Textarea
                rows={6}
                className="mt-2 font-mono text-[12px]"
                placeholder={"Email,First name,Last name,Company\njane@utility.com,Jane,Doe,Example Utility"}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
              />
            </Field>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email" className="sm:col-span-2">
              <Input type="email" value={one.email} onChange={(e) => setOne((o) => ({ ...o, email: e.target.value }))} placeholder="jane@utility.com" />
            </Field>
            <Field label="First name">
              <Input value={one.firstName} onChange={(e) => setOne((o) => ({ ...o, firstName: e.target.value }))} />
            </Field>
            <Field label="Last name">
              <Input value={one.lastName} onChange={(e) => setOne((o) => ({ ...o, lastName: e.target.value }))} />
            </Field>
            <Field label="Company" className="sm:col-span-2">
              <Input value={one.company} onChange={(e) => setOne((o) => ({ ...o, company: e.target.value }))} />
            </Field>
          </div>
        )}
        <Field label="List (optional)" hint="Group people by what they signed up for, e.g. “Newsletter” or “FEST webinar”. Filter by it in Bulk email.">
          <Input value={list} maxLength={60} list="audience-lists" onChange={(e) => setList(e.target.value)} placeholder="Newsletter" />
          <datalist id="audience-lists">
            {lists.map((l) => (
              <option key={l} value={l} />
            ))}
          </datalist>
        </Field>
        <label className="flex items-start gap-2 text-[13px]">
          <input type="checkbox" className="mt-0.5 size-4 accent-current" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          {mode === "import" ? "These people agreed to get emails from us." : "This person agreed to get emails from us."}
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending || !valid || !consent}>
            {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} {mode === "import" ? `Add ${valid.toLocaleString()}` : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
