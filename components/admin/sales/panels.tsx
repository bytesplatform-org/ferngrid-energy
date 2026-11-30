"use client";
import { useState } from "react";
import { CalendarPlus, Check, ClipboardList, ExternalLink, ListPlus, Mail, Phone, Plus, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { PACKAGES, READINESS, REGIONS, STAGES, festFit, sum, type ActivityType, type PackageId, type Readiness, type Region } from "@/lib/admin/sales";
import { createContact, logActivity, moveDeal, sendQuestionnaire, toggleTask, updateAccount, updateDeal } from "@/lib/admin/sales-actions";
import { cn, daysUntil, formatDate, formatMoney } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { Select } from "@/components/admin/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/admin/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { Textarea } from "@/components/admin/ui/textarea";
import { Avatar } from "@/components/admin/shared/avatar";
import { BookingDialog, ComposeDialog, NewDealDialog, TaskDialog } from "./dialogs";
import { ActivityTimeline, Field, FitBadge, PackageBadge, ReadinessBadge, StageBadge, StageDot, usePanels, useSales } from "./shared";

/** The deal and account panels, mounted once in the shell and driven by ?deal= / ?account=. */
export function SalesPanels() {
  const { dealId, accountId, close } = usePanels();
  return (
    <>
      <Sheet open={!!dealId} onOpenChange={(o) => !o && close()}>
        <SheetContent className="max-w-2xl" aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}>
          {dealId && <DealPanel id={dealId} />}
        </SheetContent>
      </Sheet>
      <Sheet open={!!accountId} onOpenChange={(o) => !o && close()}>
        <SheetContent className="max-w-2xl" aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}>
          {accountId && <AccountPanel id={accountId} />}
        </SheetContent>
      </Sheet>
    </>
  );
}

/* ---- log a call / note / meeting --------------------------------------------------- */

function LogBox({ accountId, dealId, contactId }: { accountId: string; dealId?: string; contactId?: string }) {
  const [type, setType] = useState<ActivityType>("call");
  const [text, setText] = useState("");
  const titles: Partial<Record<ActivityType, string>> = { call: "Call logged", meeting: "Meeting notes", note: "Note" };
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="mb-2 flex gap-1">
        {(["call", "meeting", "note"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={cn("rounded-md px-2.5 py-1 text-[12px] font-medium capitalize", type === t ? "bg-dark text-white" : "text-muted-foreground hover:bg-muted")}
          >
            {t}
          </button>
        ))}
      </div>
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder={type === "call" ? "What was discussed?" : type === "meeting" ? "Meeting notes" : "Add a note"} className="min-h-0 border-0 bg-zinc-50 shadow-none" />
      <div className="mt-2 flex justify-end">
        <Button
          size="sm"
          disabled={!text.trim()}
          onClick={() => {
            logActivity({ type, accountId, dealId, contactId, title: titles[type]!, body: text.trim() });
            setText("");
            toast.success("Added to the timeline");
          }}
        >
          <Plus /> Log {type}
        </Button>
      </div>
    </div>
  );
}

/* ---- deal ------------------------------------------------------------------------ */

function DealPanel({ id }: { id: string }) {
  const sales = useSales();
  const { openAccount } = usePanels();
  const deal = sales.deals.find((d) => d.id === id);
  const [compose, setCompose] = useState(false);
  const [task, setTask] = useState(false);
  const [booking, setBooking] = useState(false);
  const [lost, setLost] = useState(false);
  const [reason, setReason] = useState("");
  if (!deal) return <p className="p-6 text-sm text-muted-foreground">This deal no longer exists.</p>;
  const account = sales.accounts.find((a) => a.id === deal.accountId)!;
  const contact = sales.contacts.find((c) => c.id === deal.contactId);
  const contacts = sales.contacts.filter((c) => c.accountId === account.id);
  const activities = sales.activities.filter((a) => a.dealId === id || (!a.dealId && a.accountId === account.id));
  const tasks = sales.tasks.filter((t) => t.dealId === id);
  const flow = STAGES.filter((s) => s.id !== "lost");
  const current = flow.findIndex((s) => s.id === deal.stage);
  const closeIn = daysUntil(deal.expectedClose);

  return (
    <>
      <SheetHeader>
        <div className="flex items-start gap-3">
          <Avatar name={account.name} size="lg" />
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-[17px]">{deal.title}</SheetTitle>
            <SheetDescription asChild>
              <button className="truncate text-left text-sm text-muted-foreground hover:text-foreground hover:underline" onClick={() => openAccount(account.id)}>
                {account.name}
              </button>
            </SheetDescription>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StageBadge stage={deal.stage} />
          <PackageBadge pkg={deal.package} />
          <span className="text-[15px] font-semibold tabular">{formatMoney(deal.value)}</span>
          <span className="text-[12px] text-muted-foreground">· {deal.source}</span>
        </div>
      </SheetHeader>

      <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {/* stage stepper */}
        {deal.stage !== "lost" ? (
          <div>
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Stage</div>
            <div className="flex gap-1">
              {flow.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  title={s.label}
                  onClick={() => {
                    moveDeal(deal.id, s.id);
                    toast.success(`Moved to ${s.label}`);
                  }}
                  className={cn("h-2 flex-1 rounded-full transition-colors", i <= current ? s.tone : "bg-zinc-200 hover:bg-zinc-300")}
                />
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
              <span>{flow[0].label}</span>
              <span className="font-medium text-foreground">{flow[current]?.label}</span>
              <span>{flow[flow.length - 1].label}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
            <span className="font-medium">Lost.</span> {deal.lostReason}
            <Button size="xs" variant="outline" className="ml-2" onClick={() => moveDeal(deal.id, "new")}>
              Reopen
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Package">
            <Select
              value={deal.package}
              onValueChange={(v) => updateDeal(deal.id, { package: v as PackageId, value: PACKAGES[v as PackageId].value })}
              className="h-8"
              aria-label="Package"
            >
              {Object.entries(PACKAGES).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Estimated value">
            <Input
              inputMode="numeric"
              value={String(deal.value)}
              onChange={(e) => updateDeal(deal.id, { value: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })}
              className="h-8 tabular"
              aria-label="Estimated value"
            />
          </Field>
          <Field label="Expected close">
            <Input
              type="date"
              value={deal.expectedClose.slice(0, 10)}
              onChange={(e) => e.target.value && updateDeal(deal.id, { expectedClose: new Date(`${e.target.value}T12:00:00`).toISOString() })}
              className="h-8"
              aria-label="Expected close"
            />
            {deal.stage !== "lost" && !["won", "onboarding"].includes(deal.stage) && (
              <div className={cn("mt-1 text-[11px]", closeIn < 0 ? "text-red-600" : "text-muted-foreground")}>
                {closeIn < 0 ? `${-closeIn} days overdue` : `in ${closeIn} days`}
              </div>
            )}
          </Field>
        </div>

        {/* contact */}
        <div className="rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            {contact && <Avatar name={contact.name} size="md" />}
            <div className="min-w-0 flex-1">
              <Select value={deal.contactId} onValueChange={(v) => updateDeal(deal.id, { contactId: v })} className="h-8 border-0 px-0 font-medium shadow-none" aria-label="Main contact">
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <div className="truncate text-[12px] text-muted-foreground">{contact?.title || contact?.role}</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setCompose(true)}>
              <Mail /> Email
            </Button>
            {contact?.phone && (
              <Button size="sm" variant="outline" asChild>
                <a href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>
                  <Phone /> Call
                </a>
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setBooking(true)}>
              <CalendarPlus /> Book meeting
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!contact}
              onClick={() => {
                sendQuestionnaire(contact!, account, deal.id);
                if (deal.stage === "new") moveDeal(deal.id, "questionnaire-sent");
                toast.success("Questionnaire sent", { description: `To ${contact!.name}` });
              }}
            >
              <ClipboardList /> Send questionnaire
            </Button>
          </div>
        </div>

        {/* tasks */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[13px] font-semibold">Tasks</div>
            <Button size="xs" variant="ghost" onClick={() => setTask(true)}>
              <ListPlus /> Add
            </Button>
          </div>
          {tasks.length ? (
            <ul className="space-y-1.5">
              {tasks.map((t) => (
                <TaskRow key={t.id} id={t.id} />
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-muted-foreground">No tasks on this deal.</p>
          )}
        </div>

        <LogBox accountId={account.id} dealId={deal.id} contactId={deal.contactId} />

        <div>
          <div className="mb-3 text-[13px] font-semibold">Timeline</div>
          <ActivityTimeline items={activities} />
        </div>
      </div>

      {deal.stage !== "lost" && !["won", "onboarding"].includes(deal.stage) && (
        <div className="flex items-center gap-2 border-t border-border px-6 py-4">
          <Button
            className="bg-emerald-600 hover:bg-emerald-700"
            onClick={() => {
              moveDeal(deal.id, "won");
              updateAccount(account.id, { readiness: "on-fest" });
              toast.success("Deal won", { description: `${account.name} · ${formatMoney(deal.value)}` });
            }}
          >
            <Trophy /> Mark won
          </Button>
          <Button variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setLost(true)}>
            <X /> Mark lost
          </Button>
        </div>
      )}

      <ComposeDialog open={compose} onOpenChange={setCompose} contactId={deal.contactId} dealId={deal.id} />
      <TaskDialog open={task} onOpenChange={setTask} accountId={account.id} dealId={deal.id} />
      <BookingDialog open={booking} onOpenChange={setBooking} accountId={account.id} contactId={deal.contactId} />
      <Dialog open={lost} onOpenChange={setLost}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Why was it lost?</DialogTitle>
          </DialogHeader>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="e.g. Chose to build their own tool" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setLost(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                moveDeal(deal.id, "lost", reason.trim() || "No reason given.");
                setLost(false);
                setReason("");
                toast("Deal marked lost");
              }}
            >
              Mark lost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function TaskRow({ id, showAccount = false }: { id: string; showAccount?: boolean }) {
  const sales = useSales();
  const { openAccount, openDeal } = usePanels();
  const t = sales.tasks.find((x) => x.id === id);
  if (!t) return null;
  const d = daysUntil(t.due);
  const account = sales.accounts.find((a) => a.id === t.accountId);
  return (
    <li className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-zinc-50">
      <button
        type="button"
        onClick={() => toggleTask(t.id)}
        aria-label={t.done ? "Mark not done" : "Mark done"}
        className={cn("flex size-5 shrink-0 items-center justify-center rounded-md border", t.done ? "border-brand-strong bg-brand-strong text-white" : "border-zinc-300 hover:border-zinc-500")}
      >
        {t.done && <Check className="size-3.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={cn("truncate text-[13px]", t.done && "text-muted-foreground line-through")}>
          {t.priority === "high" && !t.done && <span className="mr-1.5 inline-block size-1.5 rounded-full bg-red-500 align-middle" />}
          {t.title}
        </div>
        {showAccount && account && (
          <button className="truncate text-[12px] text-muted-foreground hover:text-foreground hover:underline" onClick={() => (t.dealId ? openDeal(t.dealId) : openAccount(account.id))}>
            {account.name}
          </button>
        )}
      </div>
      <span className={cn("shrink-0 text-[12px] tabular", t.done ? "text-zinc-400" : d < 0 ? "font-medium text-red-600" : d === 0 ? "font-medium text-amber-600" : "text-muted-foreground")}>
        {t.done ? "Done" : d < 0 ? `${-d}d overdue` : d === 0 ? "Today" : d === 1 ? "Tomorrow" : formatDate(t.due, { month: "short", day: "numeric" })}
      </span>
    </li>
  );
}

/* ---- account --------------------------------------------------------------------- */

function AccountPanel({ id }: { id: string }) {
  const sales = useSales();
  const { openDeal } = usePanels();
  const account = sales.accounts.find((a) => a.id === id);
  const [newDeal, setNewDeal] = useState(false);
  const [compose, setCompose] = useState<string | null>(null);
  const [task, setTask] = useState(false);
  const [booking, setBooking] = useState(false);
  const [addContact, setAddContact] = useState(false);
  if (!account) return <p className="p-6 text-sm text-muted-foreground">This account no longer exists.</p>;
  const contacts = sales.contacts.filter((c) => c.accountId === id);
  const deals = sales.deals.filter((d) => d.accountId === id);
  const activities = sales.activities.filter((a) => a.accountId === id);
  const tasks = sales.tasks.filter((t) => t.accountId === id);
  const bookings = sales.bookings.filter((b) => b.accountId === id);

  return (
    <>
      <SheetHeader>
        <div className="flex items-start gap-3">
          <Avatar name={account.name} size="lg" />
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-[17px]">{account.name}</SheetTitle>
            <SheetDescription>
              Balancing Authority · {account.region}
              {account.peakMw ? ` · ${account.peakMw.toLocaleString()} MW peak` : ""}
            </SheetDescription>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ReadinessBadge readiness={account.readiness} />
          <FitBadge account={account} />
          <span className="text-[12px] text-muted-foreground">· {account.source}</span>
        </div>
      </SheetHeader>

      <Tabs defaultValue="overview" className="flex min-h-0 flex-1 flex-col">
        <TabsList className="px-6 pt-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="people">People · {contacts.length}</TabsTrigger>
          <TabsTrigger value="deals">Deals · {deals.length}</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 pb-6">
          <TabsContent value="overview" className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="BAL-007-1 readiness">
                <Select value={account.readiness} onValueChange={(v) => updateAccount(id, { readiness: v as Readiness })} className="h-8" aria-label="Readiness">
                  {Object.entries(READINESS).map(([k, r]) => (
                    <option key={k} value={k}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Region">
                <Select value={account.region} onValueChange={(v) => updateAccount(id, { region: v as Region })} className="h-8" aria-label="Region">
                  {REGIONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Generation mix">{account.fuels.length ? account.fuels.join(", ") : "Not recorded"}</Field>
              <Field label="FEST fit">
                {festFit(account)} — {account.inventoried ? "stores oil or coal on site / dual-fuel units" : "little stored fuel on site"}
              </Field>
              <Field label="Pipeline">
                {formatMoney(sum(deals.filter((d) => !["lost"].includes(d.stage))))} across {deals.length} {deals.length === 1 ? "deal" : "deals"}
              </Field>
              <Field label="Website">
                {account.website ? (
                  <a href={account.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-strong hover:underline">
                    {account.website.replace(/^https?:\/\/(www\.)?/, "")} <ExternalLink className="size-3" />
                  </a>
                ) : (
                  "—"
                )}
              </Field>
            </div>
            <Field label="Notes">
              <Textarea value={account.notes} onChange={(e) => updateAccount(id, { notes: e.target.value })} rows={3} placeholder="Fuel mix, current tools, who signs off…" className="bg-zinc-50/60" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setNewDeal(true)}>
                <Plus /> New deal
              </Button>
              <Button size="sm" variant="outline" onClick={() => setBooking(true)} disabled={!contacts.length}>
                <CalendarPlus /> Book meeting
              </Button>
              <Button size="sm" variant="outline" onClick={() => setTask(true)}>
                <ListPlus /> Add task
              </Button>
            </div>
            {(tasks.length > 0 || bookings.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[13px] font-semibold">Tasks</div>
                  <ul className="space-y-1">{tasks.length ? tasks.map((t) => <TaskRow key={t.id} id={t.id} />) : <li className="text-[12.5px] text-muted-foreground">None</li>}</ul>
                </div>
                <div>
                  <div className="mb-1.5 text-[13px] font-semibold">Meetings</div>
                  <ul className="space-y-1.5">
                    {bookings.length ? (
                      bookings.map((b) => (
                        <li key={b.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                          <span>{b.kind}</span>
                          <span className="text-muted-foreground">
                            {formatDate(b.at, { month: "short", day: "numeric" })} · {b.status === "scheduled" ? "Scheduled" : b.status === "held" ? "Held" : "No-show"}
                          </span>
                        </li>
                      ))
                    ) : (
                      <li className="text-[12.5px] text-muted-foreground">None</li>
                    )}
                  </ul>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="people" className="space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <Avatar name={c.name} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13px] font-medium">
                    {c.name}
                    <Badge variant="outline">{c.role}</Badge>
                  </div>
                  <div className="truncate text-[12px] text-muted-foreground">{[c.title, c.email, c.phone].filter(Boolean).join(" · ")}</div>
                </div>
                <Button size="icon-sm" variant="ghost" aria-label={`Email ${c.name}`} onClick={() => setCompose(c.id)}>
                  <Mail />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setAddContact(true)}>
              <Plus /> Add person
            </Button>
          </TabsContent>

          <TabsContent value="deals" className="space-y-2">
            {deals.map((d) => (
              <button key={d.id} onClick={() => openDeal(d.id)} className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left hover:bg-zinc-50">
                <StageDot stage={d.stage} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{d.title}</div>
                  <div className="text-[12px] text-muted-foreground">{STAGES.find((s) => s.id === d.stage)?.label}</div>
                </div>
                <PackageBadge pkg={d.package} />
                <span className="text-[13px] font-semibold tabular">{formatMoney(d.value)}</span>
              </button>
            ))}
            <Button size="sm" variant="outline" onClick={() => setNewDeal(true)}>
              <Plus /> New deal
            </Button>
          </TabsContent>

          <TabsContent value="activity" className="space-y-5">
            <LogBox accountId={id} contactId={contacts[0]?.id} />
            <ActivityTimeline items={activities} />
          </TabsContent>
        </div>
      </Tabs>

      <NewDealDialog open={newDeal} onOpenChange={setNewDeal} accountId={id} onCreated={openDeal} />
      <ComposeDialog open={!!compose} onOpenChange={(o) => !o && setCompose(null)} contactId={compose ?? undefined} />
      <TaskDialog open={task} onOpenChange={setTask} accountId={id} />
      {contacts.length > 0 && <BookingDialog open={booking} onOpenChange={setBooking} accountId={id} />}
      <AddContactDialog open={addContact} onOpenChange={setAddContact} accountId={id} />
    </>
  );
}

function AddContactDialog({ open, onOpenChange, accountId }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string }) {
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"Decision maker" | "Champion" | "Technical" | "Procurement">("Technical");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a person</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} className="h-10" aria-label="Full name" />
          <Input placeholder="Job title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-10" aria-label="Job title" />
          <Input placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" aria-label="Email" />
          <Input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-10" aria-label="Phone" />
          <Select value={role} onValueChange={(v) => setRole(v as typeof role)} aria-label="Role">
            <option>Decision maker</option>
            <option>Champion</option>
            <option>Technical</option>
            <option>Procurement</option>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim()}
            onClick={() => {
              createContact({ accountId, name: name.trim(), title: title.trim(), email: email.trim(), phone: phone.trim(), role });
              toast.success(`${name.trim()} added`);
              setName("");
              setTitle("");
              setEmail("");
              setPhone("");
              onOpenChange(false);
            }}
          >
            <Plus /> Add person
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

