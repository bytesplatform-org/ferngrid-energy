"use client";
import { useMemo, useState } from "react";
import { CalendarPlus, ListPlus, Plus, Save, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PACKAGES, REGIONS, SOURCES, fillTemplate, type Campaign, type PackageId, type Region, type Sequence, type Source } from "@/lib/admin/sales";
import { createAccount, createBooking, createDeal, createTask, deleteCampaign, enroll, saveCampaign, sendEmail } from "@/lib/admin/sales-actions";
import { cn, isoOffset } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Select } from "@/components/admin/ui/select";
import { Textarea } from "@/components/admin/ui/textarea";
import { useSales } from "./shared";

function Row({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-[12px]">
        {label}
      </Label>
      {children}
    </div>
  );
}

/* ---- compose an email ---------------------------------------------------------- */

export function ComposeDialog({
  open,
  onOpenChange,
  contactId,
  dealId,
  templateId: initialTemplate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  contactId?: string;
  dealId?: string;
  templateId?: string;
}) {
  const sales = useSales();
  const [to, setTo] = useState(contactId ?? "");
  const [templateId, setTemplateId] = useState(initialTemplate ?? "");
  const contact = sales.contacts.find((c) => c.id === (to || contactId));
  const account = sales.accounts.find((a) => a.id === contact?.accountId);
  const tpl = sales.templates.find((t) => t.id === templateId);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [seeded, setSeeded] = useState<string | null>(null);
  // Fill subject and body when the template or recipient changes.
  const key = `${templateId}|${to || contactId}`;
  if (open && seeded !== key) {
    setSeeded(key);
    if (tpl) {
      setSubject(fillTemplate(tpl.subject, contact, account));
      setBody(fillTemplate(tpl.body, contact, account));
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setSeeded(null);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>New email</DialogTitle>
          <DialogDescription>{account ? `To ${contact?.name} at ${account.name}` : "Choose who to write to."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="To">
            <Select value={to || contactId || ""} onValueChange={setTo} placeholder="Choose a contact" aria-label="To">
              {sales.contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {sales.accounts.find((a) => a.id === c.accountId)?.name}
                </option>
              ))}
            </Select>
          </Row>
          <Row label="Template">
            <Select value={templateId} onValueChange={setTemplateId} placeholder="Start from a template" aria-label="Template">
              {sales.templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Row>
        </div>
        <Row label="Subject" htmlFor="compose-subject">
          <Input id="compose-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="h-10" />
        </Row>
        <Row label="Message" htmlFor="compose-body">
          <Textarea id="compose-body" rows={11} value={body} onChange={(e) => setBody(e.target.value)} className="leading-relaxed" />
        </Row>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!contact || !account || !subject.trim()}
            onClick={() => {
              sendEmail({ contact: contact!, account: account!, subject, body, templateId: templateId || undefined, dealId });
              toast.success(`Email sent to ${contact!.name}`);
              onOpenChange(false);
              setSeeded(null);
            }}
          >
            <Send /> Send email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- new deal ----------------------------------------------------------------- */

export function NewDealDialog({ open, onOpenChange, accountId: fixedAccount, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; accountId?: string; onCreated?: (id: string) => void }) {
  const sales = useSales();
  const [accountId, setAccountId] = useState(fixedAccount ?? "");
  const acc = fixedAccount ?? accountId;
  const contacts = sales.contacts.filter((c) => c.accountId === acc);
  const [contactId, setContactId] = useState("");
  const [pkg, setPkg] = useState<PackageId>("standard");
  const [value, setValue] = useState(String(PACKAGES.standard.value));
  const account = sales.accounts.find((a) => a.id === acc);
  const contact = contacts.find((c) => c.id === contactId) ?? contacts[0];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New deal</DialogTitle>
          <DialogDescription>Starts in “New lead”. Value defaults to the package&apos;s list estimate.</DialogDescription>
        </DialogHeader>
        {!fixedAccount && (
          <Row label="Account">
            <Select value={accountId} onValueChange={(v) => { setAccountId(v); setContactId(""); }} placeholder="Choose an account" aria-label="Account">
              {sales.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Row>
        )}
        <Row label="Main contact">
          <Select value={contact?.id ?? ""} onValueChange={setContactId} placeholder="Choose a contact" disabled={!contacts.length} aria-label="Contact">
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.title}
              </option>
            ))}
          </Select>
        </Row>
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Package">
            <Select
              value={pkg}
              onValueChange={(v) => {
                setPkg(v as PackageId);
                setValue(String(PACKAGES[v as PackageId].value));
              }}
              aria-label="Package"
            >
              {Object.entries(PACKAGES).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.label} · {p.name}
                </option>
              ))}
            </Select>
          </Row>
          <Row label="Estimated value ($)" htmlFor="deal-value">
            <Input id="deal-value" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, ""))} className="h-9" />
          </Row>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!account || !contact}
            onClick={() => {
              const id = createDeal({ accountId: account!.id, contactId: contact!.id, package: pkg, value: Number(value) || PACKAGES[pkg].value, source: account!.source });
              toast.success("Deal created", { description: `${account!.name} · ${PACKAGES[pkg].label}` });
              onOpenChange(false);
              onCreated?.(id);
            }}
          >
            <Plus /> Create deal
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- new account -------------------------------------------------------------- */

export function NewAccountDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated?: (id: string) => void }) {
  const [name, setName] = useState("");
  const [region, setRegion] = useState<Region>("WECC");
  const [source, setSource] = useState<Source>("Outbound");
  const [mw, setMw] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a Balancing Authority</DialogTitle>
        </DialogHeader>
        <Row label="Name" htmlFor="acc-name">
          <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} className="h-10" autoFocus />
        </Row>
        <div className="grid gap-4 sm:grid-cols-3">
          <Row label="Region">
            <Select value={region} onValueChange={(v) => setRegion(v as Region)} aria-label="Region">
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Row>
          <Row label="Lead source">
            <Select value={source} onValueChange={(v) => setSource(v as Source)} aria-label="Source">
              {SOURCES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Row>
          <Row label="Peak load (MW)" htmlFor="acc-mw">
            <Input id="acc-mw" inputMode="numeric" value={mw} onChange={(e) => setMw(e.target.value.replace(/[^\d]/g, ""))} className="h-9" />
          </Row>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim()}
            onClick={() => {
              const id = createAccount({ name: name.trim(), region, source, peakMw: Number(mw) || 0 });
              toast.success(`${name.trim()} added`);
              setName("");
              setMw("");
              onOpenChange(false);
              onCreated?.(id);
            }}
          >
            <Plus /> Add account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- new task ----------------------------------------------------------------- */

export function TaskDialog({ open, onOpenChange, accountId, dealId }: { open: boolean; onOpenChange: (o: boolean) => void; accountId?: string; dealId?: string }) {
  const sales = useSales();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(isoOffset(1).slice(0, 10));
  const [high, setHigh] = useState(false);
  const [acc, setAcc] = useState(accountId ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New task</DialogTitle>
        </DialogHeader>
        <Row label="Task" htmlFor="task-title">
          <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Send package options" className="h-10" autoFocus />
        </Row>
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Due" htmlFor="task-due">
            <Input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-9" />
          </Row>
          <Row label="Priority">
            <Select value={high ? "high" : "normal"} onValueChange={(v) => setHigh(v === "high")} aria-label="Priority">
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </Select>
          </Row>
        </div>
        {!accountId && (
          <Row label="Account (optional)">
            <Select value={acc} onValueChange={setAcc} placeholder="No account" aria-label="Account">
              {sales.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Row>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!title.trim()}
            onClick={() => {
              createTask({ title: title.trim(), due: new Date(`${due}T12:00:00`).toISOString(), priority: high ? "high" : "normal", accountId: acc || undefined, dealId });
              toast.success("Task added");
              setTitle("");
              onOpenChange(false);
            }}
          >
            <ListPlus /> Add task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- book a consultation / demo ---------------------------------------------- */

export function BookingDialog({ open, onOpenChange, accountId, contactId }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string; contactId?: string }) {
  const sales = useSales();
  const contacts = sales.contacts.filter((c) => c.accountId === accountId);
  const [kind, setKind] = useState<"Consultation" | "FEST demo">("Consultation");
  const [date, setDate] = useState(isoOffset(3).slice(0, 10));
  const [time, setTime] = useState("10:00");
  const [who, setWho] = useState(contactId ?? contacts[0]?.id ?? "");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Book a meeting</DialogTitle>
          <DialogDescription>Consultations are 30 minutes; FEST demos about an hour.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Meeting">
            <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)} aria-label="Meeting">
              <option>Consultation</option>
              <option>FEST demo</option>
            </Select>
          </Row>
          <Row label="With">
            <Select value={who} onValueChange={setWho} aria-label="With">
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Row>
          <Row label="Date" htmlFor="bk-date">
            <Input id="bk-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9" />
          </Row>
          <Row label="Time" htmlFor="bk-time">
            <Input id="bk-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="h-9" />
          </Row>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!who}
            onClick={() => {
              createBooking({ accountId, contactId: who, kind, at: new Date(`${date}T${time}:00`).toISOString() });
              toast.success(`${kind} booked`, { description: "A calendar invite has been sent." });
              onOpenChange(false);
            }}
          >
            <CalendarPlus /> Book
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- enrol in a sequence -------------------------------------------------------- */

export function EnrollDialog({ open, onOpenChange, sequence, preselect = [] }: { open: boolean; onOpenChange: (o: boolean) => void; sequence?: Sequence; preselect?: string[] }) {
  const sales = useSales();
  const [seqId, setSeqId] = useState(sequence?.id ?? sales.sequences[0]?.id ?? "");
  const [picked, setPicked] = useState<Set<string>>(new Set(preselect));
  const [q, setQ] = useState("");
  const seq = sales.sequences.find((s) => s.id === (sequence?.id ?? seqId));
  const enrolled = useMemo(() => new Set(sales.enrollments.filter((e) => e.sequenceId === seq?.id && e.status === "active").map((e) => e.contactId)), [sales.enrollments, seq]);
  const list = sales.contacts.filter((c) => {
    const a = sales.accounts.find((x) => x.id === c.accountId);
    const t = q.trim().toLowerCase();
    return !t || c.name.toLowerCase().includes(t) || a?.name.toLowerCase().includes(t);
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add people to a sequence</DialogTitle>
          <DialogDescription>The first step goes out now; later steps follow on schedule and stop when someone replies.</DialogDescription>
        </DialogHeader>
        {!sequence && (
          <Row label="Sequence">
            <Select value={seqId} onValueChange={setSeqId} aria-label="Sequence">
              {sales.sequences.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Row>
        )}
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people or accounts" className="h-9" />
        <ul className="scrollbar-thin max-h-72 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-border">
          {list.map((c) => {
            const a = sales.accounts.find((x) => x.id === c.accountId);
            const already = enrolled.has(c.id);
            return (
              <li key={c.id}>
                <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] hover:bg-zinc-50", already && "cursor-default opacity-50")}>
                  <input
                    type="checkbox"
                    disabled={already}
                    checked={picked.has(c.id) || already}
                    onChange={(e) =>
                      setPicked((p) => {
                        const n = new Set(p);
                        if (e.target.checked) n.add(c.id);
                        else n.delete(c.id);
                        return n;
                      })
                    }
                    className="size-4 accent-[#4a6438]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-[12px] text-muted-foreground">
                      {c.title || c.role} · {a?.name}
                    </span>
                  </span>
                  {already && <span className="text-[11px] text-muted-foreground">Already in</span>}
                </label>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!seq || !picked.size}
            onClick={() => {
              enroll(seq!, [...picked]);
              toast.success(`${picked.size} ${picked.size === 1 ? "person" : "people"} added to “${seq!.name}”`);
              setPicked(new Set());
              onOpenChange(false);
            }}
          >
            <Send /> Start sequence
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---- add / edit a campaign ------------------------------------------------------- */

const CHANNELS: Campaign["channel"][] = ["Email", "LinkedIn", "Conference", "Website"];
const COUNTS = [
  ["reached", "Reached"],
  ["clicks", "Clicks"],
  ["enquiries", "Enquiries"],
  ["deals", "Deals"],
] as const;

/** Mount with a key per campaign (or "new"), so the form starts from that campaign. */
export function CampaignDialog({ open, onOpenChange, campaign }: { open: boolean; onOpenChange: (o: boolean) => void; campaign?: Campaign }) {
  const [name, setName] = useState(campaign?.name ?? "");
  const [channel, setChannel] = useState<Campaign["channel"]>(campaign?.channel ?? "Email");
  const [started, setStarted] = useState((campaign?.startedAt ?? isoOffset(0)).slice(0, 10));
  const [counts, setCounts] = useState({
    reached: String(campaign?.reached ?? 0),
    clicks: String(campaign?.clicks ?? 0),
    enquiries: String(campaign?.enquiries ?? 0),
    deals: String(campaign?.deals ?? 0),
  });
  const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{campaign ? "Edit campaign" : "New campaign"}</DialogTitle>
          <DialogDescription>Keep the numbers up to date as the campaign runs.</DialogDescription>
        </DialogHeader>
        <Row label="Name" htmlFor="cmp-name">
          <Input id="cmp-name" value={name} maxLength={200} onChange={(e) => setName(e.target.value)} placeholder="e.g. April 2027 deadline countdown" className="h-10" autoFocus />
        </Row>
        <div className="grid gap-4 sm:grid-cols-2">
          <Row label="Channel">
            <Select value={channel} onValueChange={(v) => setChannel(v as Campaign["channel"])} aria-label="Channel">
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Row>
          <Row label="Started" htmlFor="cmp-start">
            <Input id="cmp-start" type="date" value={started} onChange={(e) => setStarted(e.target.value)} className="h-9" />
          </Row>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COUNTS.map(([k, label]) => (
            <Row key={k} label={label} htmlFor={`cmp-${k}`}>
              <Input id={`cmp-${k}`} type="number" min={0} inputMode="numeric" value={counts[k]} onChange={(e) => setCounts((c) => ({ ...c, [k]: e.target.value }))} className="h-9" />
            </Row>
          ))}
        </div>
        <DialogFooter className="sm:justify-between">
          {campaign ? (
            <Button
              variant="ghost"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => {
                deleteCampaign(campaign.id);
                toast.success("Campaign deleted");
                onOpenChange(false);
              }}
            >
              <Trash2 /> Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              disabled={!name.trim() || !started}
              onClick={() => {
                saveCampaign({
                  id: campaign?.id,
                  name: name.trim(),
                  channel,
                  startedAt: new Date(`${started}T12:00:00`).toISOString(),
                  reached: num(counts.reached),
                  clicks: num(counts.clicks),
                  enquiries: num(counts.enquiries),
                  deals: num(counts.deals),
                });
                toast.success(campaign ? "Campaign saved" : "Campaign added");
                onOpenChange(false);
              }}
            >
              {campaign ? <Save /> : <Plus />} {campaign ? "Save" : "Add campaign"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
