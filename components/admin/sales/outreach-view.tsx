"use client";
import { useMemo, useState } from "react";
import { Mail, MailCheck, MailOpen, Pause, PenLine, Play, Plus, Reply, Save, SquareCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { MERGE_FIELDS, fillTemplate, type Sequence, type Template } from "@/lib/admin/sales";
import { saveTemplate, setEnrollmentStatus, toggleSequence } from "@/lib/admin/sales-actions";
import { cn, daysAgo, formatDate, relativeTime, uid } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Switch } from "@/components/admin/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { Textarea } from "@/components/admin/ui/textarea";
import { Avatar } from "@/components/admin/shared/avatar";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard } from "@/components/admin/shared/stat-card";
import { ComposeDialog, EnrollDialog } from "./dialogs";
import { usePanels, useSales } from "./shared";

export function OutreachView() {
  const sales = useSales();
  const [compose, setCompose] = useState(false);
  const emails = sales.activities.filter((a) => a.type === "email");
  const recent = emails.filter((e) => daysAgo(e.at) < 30);
  const opened = recent.filter((e) => e.status === "opened" || e.status === "replied").length;
  const replied = recent.filter((e) => e.status === "replied").length;
  const active = sales.enrollments.filter((e) => e.status === "active").length;
  const pct = (n: number) => (recent.length ? Math.round((n / recent.length) * 100) : 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Outreach"
        description="Sequences, templates and every email sent to Balancing Authorities"
        actions={
          <Button onClick={() => setCompose(true)}>
            <PenLine /> New email
          </Button>
        }
        className="mb-0"
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="Emails · last 30 days" value={recent.length} hint={`${emails.length} sent in total`} />
        <StatCard label="Open rate" value={`${pct(opened)}%`} icon={MailOpen} hint="Opened or replied" />
        <StatCard label="Reply rate" value={`${pct(replied)}%`} icon={Reply} hint={`${replied} replies in 30 days`} />
        <StatCard label="In a sequence" value={active} icon={MailCheck} hint="Getting scheduled follow-ups" />
      </div>
      <Tabs defaultValue="sequences">
        <TabsList>
          <TabsTrigger value="sequences">Sequences</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="sent">Sent</TabsTrigger>
        </TabsList>
        <TabsContent value="sequences" className="space-y-5">
          {sales.sequences.map((s) => (
            <SequenceCard key={s.id} seq={s} />
          ))}
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesTab />
        </TabsContent>
        <TabsContent value="sent">
          <SentTab />
        </TabsContent>
      </Tabs>
      <ComposeDialog open={compose} onOpenChange={setCompose} />
    </div>
  );
}

const STATUS = { active: "info", replied: "success", finished: "secondary", paused: "warning" } as const;

function SequenceCard({ seq }: { seq: Sequence }) {
  const sales = useSales();
  const { openAccount } = usePanels();
  const [enrolling, setEnrolling] = useState(false);
  const people = sales.enrollments.filter((e) => e.sequenceId === seq.id);
  const replied = people.filter((e) => e.status === "replied").length;
  const done = people.filter((e) => e.status !== "active" && e.status !== "paused").length;
  return (
    <Card>
      <CardHeader className="flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <CardTitle className="flex items-center gap-2">
            {seq.name}
            <Badge variant={seq.active ? "success" : "secondary"} dot>
              {seq.active ? "Running" : "Paused"}
            </Badge>
          </CardTitle>
          <CardDescription>{seq.description}</CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Switch checked={seq.active} onCheckedChange={() => toggleSequence(seq.id)} aria-label={`Run ${seq.name}`} />
            {seq.active ? "On" : "Off"}
          </label>
          <Button size="sm" onClick={() => setEnrolling(true)}>
            <UserPlus /> Add people
          </Button>
        </div>
      </CardHeader>
      <div className="space-y-4 px-5 pb-5">
        <ol className="flex flex-wrap items-center gap-2">
          {seq.steps.map((st, i) => {
            const tpl = sales.templates.find((t) => t.id === st.templateId);
            return (
              <li key={i} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-5 bg-border" />}
                <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-zinc-50 px-3 py-1.5 text-[12.5px]">
                  <span className="font-semibold tabular text-muted-foreground">Day {st.day}</span>
                  {st.kind === "email" ? <Mail className="size-3.5 text-sky-600" /> : <SquareCheck className="size-3.5 text-amber-600" />}
                  {st.kind === "email" ? tpl?.name : st.title}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[12.5px] text-muted-foreground">
          <span>
            <span className="font-semibold text-foreground tabular">{people.filter((e) => e.status === "active").length}</span> active
          </span>
          <span>
            <span className="font-semibold text-foreground tabular">{replied}</span> replied
          </span>
          <span>
            <span className="font-semibold text-foreground tabular">{people.length ? Math.round((replied / Math.max(1, done)) * 100) : 0}%</span> reply rate (completed)
          </span>
        </div>
        {people.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Person</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead className="text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {people.map((e) => {
                  const c = sales.contacts.find((x) => x.id === e.contactId);
                  const a = sales.accounts.find((x) => x.id === c?.accountId);
                  return (
                    <TableRow key={e.id}>
                      <TableCell>
                        <button className="flex items-center gap-2.5 text-left" onClick={() => a && openAccount(a.id)}>
                          <Avatar name={c?.name ?? "?"} size="md" />
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-medium">{c?.name}</span>
                            <span className="block truncate text-[12px] text-muted-foreground">{a?.name}</span>
                          </span>
                        </button>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex gap-0.5">
                            {seq.steps.map((_, i) => (
                              <span key={i} className={cn("h-1.5 w-5 rounded-full", i < e.step ? "bg-brand" : "bg-zinc-200")} />
                            ))}
                          </div>
                          <span className="text-[12px] text-muted-foreground tabular">
                            {Math.min(e.step, seq.steps.length)}/{seq.steps.length}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS[e.status]} className="capitalize">
                          {e.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13px] text-zinc-600">{formatDate(e.startedAt, { month: "short", day: "numeric" })}</TableCell>
                      <TableCell className="text-right">
                        {(e.status === "active" || e.status === "paused") && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            aria-label={e.status === "active" ? "Pause" : "Resume"}
                            onClick={() => setEnrollmentStatus(e.id, e.status === "active" ? "paused" : "active")}
                          >
                            {e.status === "active" ? <Pause /> : <Play />}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
      <EnrollDialog open={enrolling} onOpenChange={setEnrolling} sequence={seq} />
    </Card>
  );
}

function TemplatesTab() {
  const sales = useSales();
  const [selected, setSelected] = useState(sales.templates[0]?.id ?? "");
  const tpl = sales.templates.find((t) => t.id === selected);
  const [draft, setDraft] = useState<Template | null>(tpl ?? null);
  if (tpl && draft?.id !== tpl.id) setDraft(tpl);
  const sample = sales.contacts[0];
  const sampleAccount = sales.accounts.find((a) => a.id === sample?.accountId);
  const dirty = !!draft && !!tpl && JSON.stringify(draft) !== JSON.stringify(tpl);
  const uses = useMemo(() => Object.fromEntries(sales.templates.map((t) => [t.id, sales.activities.filter((a) => a.templateId === t.id).length])), [sales]);

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="h-fit p-2">
        <ul className="space-y-0.5">
          {sales.templates.map((t) => (
            <li key={t.id}>
              <button
                onClick={() => setSelected(t.id)}
                className={cn("flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left", selected === t.id ? "bg-primary-soft" : "hover:bg-zinc-50")}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{t.name}</span>
                  <span className="block text-[11.5px] text-muted-foreground">{t.category}</span>
                </span>
                <span className="text-[11px] text-muted-foreground tabular">{uses[t.id]} sent</span>
              </button>
            </li>
          ))}
        </ul>
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 w-full justify-start"
          onClick={() => {
            const t: Template = { id: uid("tpl"), name: "New template", category: "Nurture", subject: "", body: "Hi {{firstName}},\n\n\n\n{{senderName}}" };
            saveTemplate(t);
            setSelected(t.id);
          }}
        >
          <Plus /> New template
        </Button>
      </Card>
      {draft && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card className="space-y-4 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[12px]">Name</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px]">Category</Label>
                <Input value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className="h-9" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Subject</Label>
              <Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="h-9" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Message</Label>
              <Textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={14} className="leading-relaxed" />
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted-foreground">
              Merge fields:
              {MERGE_FIELDS.map((f) => (
                <button key={f} type="button" onClick={() => setDraft({ ...draft, body: `${draft.body}{{${f}}}` })} className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 hover:bg-zinc-200">
                  {`{{${f}}}`}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              {dirty && (
                <Button variant="outline" onClick={() => setDraft(tpl!)}>
                  Discard
                </Button>
              )}
              <Button
                disabled={!dirty}
                onClick={() => {
                  saveTemplate(draft);
                  toast.success("Template saved");
                }}
              >
                <Save /> Save template
              </Button>
            </div>
          </Card>
          <Card className="h-fit p-5">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Preview · {sample ? `${sample.name} at ${sampleAccount?.name ?? "their company"}` : "with placeholder names until you add a contact"}</div>
            <div className="mt-3 border-b border-border pb-3 text-[14px] font-semibold">{fillTemplate(draft.subject, sample, sampleAccount) || "(no subject)"}</div>
            <p className="mt-3 whitespace-pre-line text-[13.5px] leading-relaxed text-zinc-700">{fillTemplate(draft.body, sample, sampleAccount)}</p>
          </Card>
        </div>
      )}
    </div>
  );
}

const EMAIL_STATUS = { sent: "secondary", opened: "info", replied: "success" } as const;

function SentTab() {
  const sales = useSales();
  const { openAccount } = usePanels();
  const emails = sales.activities.filter((a) => a.type === "email");
  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>To</TableHead>
            <TableHead>Subject</TableHead>
            <TableHead>Template</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Sent</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {emails.map((e) => {
            const c = sales.contacts.find((x) => x.id === e.contactId);
            const a = sales.accounts.find((x) => x.id === e.accountId);
            const t = sales.templates.find((x) => x.id === e.templateId);
            return (
              <TableRow key={e.id} className="cursor-pointer" onClick={() => a && openAccount(a.id)}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Avatar name={c?.name ?? "?"} size="md" />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{c?.name}</div>
                      <div className="truncate text-[12px] text-muted-foreground">{a?.name}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="max-w-[320px] truncate text-[13px]">{e.subject}</TableCell>
                <TableCell className="text-[12.5px] text-muted-foreground">{t?.name ?? "Custom"}</TableCell>
                <TableCell>
                  {e.status && (
                    <Badge variant={EMAIL_STATUS[e.status]} className="capitalize">
                      {e.status}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap text-right text-[13px] text-zinc-600">{relativeTime(e.at)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

