"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Bell, Loader2, MailCheck, Palette, Plus, Reply, RotateCcw, Save, Send, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_EMAIL_SETTINGS, EMAIL_LIMITS, PLACEHOLDERS, type EmailSettings, type EmailTemplate } from "@/lib/email/settings";
import { previewEmail, saveEmailSettings, saveEmailTemplates, sendTestEmail, type PreviewKind } from "@/lib/admin/email-actions";
import { cn } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Switch } from "@/components/admin/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { Textarea } from "@/components/admin/ui/textarea";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Field, useLeaveWarning, useSaveShortcut } from "@/components/admin/content/form";

type Tab = "templates" | "autoReply" | "notification" | "design";
type Draft = { settings: EmailSettings; templates: EmailTemplate[]; recipientsText: string };

const tempId = () => `new-${Math.random().toString(36).slice(2, 10)}`;
const isNew = (id: string) => id.startsWith("new-");
const parseList = (s: string) =>
  s
    .split(/[\s,;]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/**
 * The Emails page: saved replies for the inbox, the automatic reply visitors
 * get, the team's notification, and the look of every email, with a live
 * preview (a sample enquiry) and "Send me a test".
 */
export function EmailsView({
  initialSettings,
  initialTemplates,
  adminEmail,
  envTeam,
}: {
  initialSettings: EmailSettings;
  initialTemplates: EmailTemplate[];
  adminEmail: string;
  envTeam: string[];
}) {
  const start0: Draft = { settings: initialSettings, templates: initialTemplates, recipientsText: initialSettings.notification.recipients.join(", ") };
  const [saved, setSaved] = useState<Draft>(start0);
  const [draft, setDraft] = useState<Draft>(start0);
  const [tab, setTab] = useState<Tab>("templates");
  const [selected, setSelected] = useState<string | null>(initialTemplates[0]?.id ?? null);
  const [pending, start] = useTransition();
  const [testing, startTest] = useTransition();

  const settingsDirty = JSON.stringify({ ...draft.settings, notification: { ...draft.settings.notification, recipients: [] } }) !==
    JSON.stringify({ ...saved.settings, notification: { ...saved.settings.notification, recipients: [] } }) || draft.recipientsText.trim() !== saved.recipientsText.trim();
  const templatesDirty = JSON.stringify(draft.templates) !== JSON.stringify(saved.templates);
  const dirty = settingsDirty || templatesDirty;
  useLeaveWarning(dirty);

  const s = draft.settings;
  const setS = (fn: (s: EmailSettings) => EmailSettings) => setDraft((d) => ({ ...d, settings: fn(d.settings) }));
  const tpl = draft.templates.find((t) => t.id === selected) ?? draft.templates[0];
  const setTpl = (id: string, patch: Partial<EmailTemplate>) => setDraft((d) => ({ ...d, templates: d.templates.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));

  const settingsToSave = (): EmailSettings => ({ ...s, notification: { ...s.notification, recipients: parseList(draft.recipientsText) } });

  const save = () =>
    start(async () => {
      if (templatesDirty) {
        const res = await saveEmailTemplates(draft.templates);
        if (!res.ok) return void toast.error("Templates not saved", { description: res.error });
        const list = res.data ?? [];
        // Keep the same template selected after new ones get their real ids.
        const index = draft.templates.findIndex((t) => t.id === selected);
        setSelected(list[index]?.id ?? list[0]?.id ?? null);
        setDraft((d) => ({ ...d, templates: list }));
        setSaved((v) => ({ ...v, templates: list }));
      }
      if (settingsDirty) {
        const res = await saveEmailSettings(settingsToSave());
        if (!res.ok) return void toast.error("Settings not saved", { description: res.error });
        setSaved((v) => ({ ...v, settings: draft.settings, recipientsText: draft.recipientsText }));
      }
      toast.success("Emails saved", { description: "New emails use these settings from now on." });
    });
  useSaveShortcut(dirty && !pending, save);

  // Live preview of the email for the open tab.
  const kind: PreviewKind = tab === "autoReply" ? "autoReply" : tab === "notification" || tab === "design" ? "notification" : "reply";
  const reply = tab === "templates" && tpl ? { subject: tpl.subject, body: tpl.body } : undefined;
  const previewKey = JSON.stringify([kind, settingsToSave(), reply]);
  const [preview, setPreview] = useState<{ key: string; subject: string; html: string } | null>(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const [k, st, r] = JSON.parse(previewKey) as [PreviewKind, EmailSettings, typeof reply];
      const res = await previewEmail(k, st, r);
      if (live && res.ok && res.data) setPreview({ key: previewKey, ...res.data });
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [previewKey]);

  const sendTest = () =>
    startTest(async () => {
      const res = await sendTestEmail(kind, settingsToSave(), reply);
      if (!res.ok) return void toast.error("Test not sent", { description: res.error });
      toast.success(`Test sent to ${res.data?.to}`, { description: "Check that inbox (and spam) in a minute." });
    });

  const addTemplate = () => {
    const t: EmailTemplate = { id: tempId(), name: "New template", subject: "Re: your enquiry to FernGrid Energy", body: "Hi {firstName},\n\n\n\nBest regards,\nFernGrid Energy", sortOrder: draft.templates.length };
    setDraft((d) => ({ ...d, templates: [...d.templates, t] }));
    setSelected(t.id);
  };
  const moveTemplate = (id: string, by: -1 | 1) =>
    setDraft((d) => {
      const i = d.templates.findIndex((t) => t.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= d.templates.length) return d;
      const next = [...d.templates];
      [next[i], next[j]] = [next[j], next[i]];
      return { ...d, templates: next };
    });

  const tabs: { id: Tab; label: string; icon: typeof Reply }[] = [
    { id: "templates", label: "Reply templates", icon: Reply },
    { id: "autoReply", label: "Automatic reply", icon: MailCheck },
    { id: "notification", label: "Team notification", icon: Bell },
    { id: "design", label: "Design", icon: Palette },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Emails"
        description="Saved replies, the automatic reply to visitors, the team's notification and the look of every email the website sends"
        meta={dirty ? <Badge variant="warning" dot>Unsaved changes</Badge> : undefined}
        actions={
          <>
            {dirty && (
              <Button variant="outline" onClick={() => setDraft(saved)}>
                <Undo2 /> Discard
              </Button>
            )}
            <Button onClick={save} disabled={!dirty || pending} title="Save (⌘S)">
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
            </Button>
          </>
        }
        className="mb-0"
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList>
          {tabs.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id}>
              <Icon /> {label}
              {id === "autoReply" && <span className={cn("ml-1 size-1.5 rounded-full", s.autoReply.enabled ? "bg-emerald-500" : "bg-zinc-300")} />}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <div className="min-w-0">
            <TabsContent value="templates" className="pt-0">
              <Card className="grid gap-0 overflow-hidden md:grid-cols-[220px_minmax(0,1fr)]">
                <div className="border-b border-border p-2 md:border-b-0 md:border-r">
                  <ul className="space-y-0.5">
                    {draft.templates.map((t, i) => (
                      <li key={t.id} className="group flex items-center">
                        <button
                          type="button"
                          onClick={() => setSelected(t.id)}
                          className={cn(
                            "min-w-0 flex-1 truncate rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                            tpl?.id === t.id ? "bg-zinc-100 font-medium" : "text-zinc-600 hover:bg-zinc-50",
                          )}
                        >
                          {t.name || "Untitled"}
                          {i === 0 && <span className="ml-1.5 text-[11px] text-muted-foreground">default</span>}
                        </button>
                        <span className="flex opacity-0 transition-opacity group-hover:opacity-100">
                          <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => moveTemplate(t.id, -1)} className="rounded p-1 text-muted-foreground hover:text-foreground disabled:opacity-30">
                            <ArrowUp className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            disabled={i === draft.templates.length - 1}
                            onClick={() => moveTemplate(t.id, 1)}
                            className="rounded p-1 text-muted-foreground hover:text-foreground disabled:opacity-30"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button variant="ghost" size="sm" className="mt-1 w-full justify-start" onClick={addTemplate} disabled={draft.templates.length >= 50}>
                    <Plus /> New template
                  </Button>
                </div>
                <div className="space-y-4 p-5">
                  {tpl ? (
                    <>
                      <Field label="Template name" htmlFor="tpl-name" hint="Only you see this, in the Reply dialog's list.">
                        <Input id="tpl-name" value={tpl.name} maxLength={EMAIL_LIMITS.templateName} onChange={(e) => setTpl(tpl.id, { name: e.target.value })} />
                      </Field>
                      <Field label="Subject" htmlFor="tpl-subject">
                        <Input id="tpl-subject" value={tpl.subject} maxLength={EMAIL_LIMITS.subject} onChange={(e) => setTpl(tpl.id, { subject: e.target.value })} />
                      </Field>
                      <PlaceholderText
                        id="tpl-body"
                        label="Message"
                        value={tpl.body}
                        onChange={(v) => setTpl(tpl.id, { body: v })}
                        hint="The visitor's own message is quoted under it automatically."
                      />
                      <div className="flex items-center justify-between border-t border-border pt-4">
                        <p className="text-[12px] text-muted-foreground">The first template fills the Reply dialog when it opens.</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50 hover:text-red-700"
                          onClick={() => {
                            const rest = draft.templates.filter((t) => t.id !== tpl.id);
                            setDraft((d) => ({ ...d, templates: rest }));
                            setSelected(rest[0]?.id ?? null);
                          }}
                        >
                          <Trash2 /> Delete
                        </Button>
                      </div>
                      {isNew(tpl.id) && <p className="text-[12px] text-amber-700">New: save to use it in the inbox.</p>}
                    </>
                  ) : (
                    <p className="py-8 text-center text-[13px] text-muted-foreground">No templates yet. Add one to reply faster from the inbox.</p>
                  )}
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="autoReply" className="pt-0">
              <Card className="space-y-4 p-5">
                <label className="flex items-start justify-between gap-4">
                  <span>
                    <span className="block text-[14px] font-medium">Send an automatic reply</span>
                    <span className="block text-[13px] text-muted-foreground">Right after someone sends a form, they get this email. Their reply comes to the team inbox.</span>
                  </span>
                  <Switch checked={s.autoReply.enabled} onCheckedChange={(v) => setS((x) => ({ ...x, autoReply: { ...x.autoReply, enabled: v } }))} />
                </label>
                <div className={cn("space-y-4", !s.autoReply.enabled && "opacity-60")}>
                  <Field label="Subject" htmlFor="ar-subject">
                    <Input id="ar-subject" value={s.autoReply.subject} maxLength={EMAIL_LIMITS.subject} onChange={(e) => setS((x) => ({ ...x, autoReply: { ...x.autoReply, subject: e.target.value } }))} />
                  </Field>
                  <PlaceholderText id="ar-body" label="Message" value={s.autoReply.body} onChange={(v) => setS((x) => ({ ...x, autoReply: { ...x.autoReply, body: v } }))} />
                  <label className="flex items-center gap-2.5 text-[13px]">
                    <Switch checked={s.autoReply.includeCopy} onCheckedChange={(v) => setS((x) => ({ ...x, autoReply: { ...x.autoReply, includeCopy: v } }))} />
                    Include a copy of what they sent
                  </label>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="notification" className="pt-0">
              <Card className="space-y-4 p-5">
                <Field
                  label="Send new enquiries to"
                  htmlFor="nt-to"
                  hint={
                    parseList(draft.recipientsText).length
                      ? "Separate addresses with commas. Each form can also have its own list (Forms page)."
                      : `Empty: the server's default (${envTeam.join(", ") || "CONTACT_TO, not set"}).`
                  }
                >
                  <Input id="nt-to" value={draft.recipientsText} placeholder={envTeam.join(", ") || "help@example.com"} onChange={(e) => setDraft((d) => ({ ...d, recipientsText: e.target.value }))} />
                </Field>
                <Field label="Subject" htmlFor="nt-subject" hint={<>Placeholders: {"{name}"}, {"{company}"} (shown as &quot; (Company)&quot; when given), {"{email}"}, {"{form}"}.</>}>
                  <Input id="nt-subject" value={s.notification.subject} maxLength={EMAIL_LIMITS.subject} onChange={(e) => setS((x) => ({ ...x, notification: { ...x.notification, subject: e.target.value } }))} />
                </Field>
                <p className="text-[12px] text-muted-foreground">Reply-to is the visitor, so answering the notification from your mail app reaches them directly. Replies sent from the inbox also copy these addresses.</p>
              </Card>
            </TabsContent>

            <TabsContent value="design" className="pt-0">
              <Card className="space-y-4 p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColorField label="Accent colour" value={s.design.accent} onChange={(v) => setS((x) => ({ ...x, design: { ...x.design, accent: v } }))} />
                  <ColorField label="Header colour" value={s.design.header} onChange={(v) => setS((x) => ({ ...x, design: { ...x.design, header: v } }))} />
                </div>
                <Field label="Header text" htmlFor="ds-brand" hint={'"FernGrid Energy" shows "Grid" in the accent colour.'}>
                  <Input id="ds-brand" value={s.design.brandName} maxLength={EMAIL_LIMITS.brandName} onChange={(e) => setS((x) => ({ ...x, design: { ...x.design, brandName: e.target.value } }))} />
                </Field>
                <Field label="Extra footer line (optional)" htmlFor="ds-foot" hint="E.g. office address or hours. Shown in the small print of every email.">
                  <Textarea id="ds-foot" rows={2} value={s.design.footerNote} maxLength={EMAIL_LIMITS.footerNote} onChange={(e) => setS((x) => ({ ...x, design: { ...x.design, footerNote: e.target.value } }))} />
                </Field>
                <Button variant="outline" size="sm" onClick={() => setS((x) => ({ ...x, design: DEFAULT_EMAIL_SETTINGS.design }))}>
                  <RotateCcw /> Back to FernGrid&apos;s design
                </Button>
              </Card>
            </TabsContent>
          </div>

          <Card className="sticky top-20 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  Preview · {kind === "reply" ? "reply from the inbox" : kind === "autoReply" ? "automatic reply" : "team notification"} · sample enquiry
                </p>
                <p className="truncate text-[13px] font-medium">{preview?.subject ?? " "}</p>
              </div>
              <Button size="sm" variant="outline" onClick={sendTest} disabled={testing} title={`Sends this email to ${adminEmail}`}>
                {testing ? <Loader2 className="animate-spin" /> : <Send />} Send me a test
              </Button>
            </div>
            <div className="relative bg-[#f8f9f7]">
              {preview ? (
                <iframe title="Email preview" sandbox="" srcDoc={preview.html} className={cn("h-[640px] w-full transition-opacity", preview.key !== previewKey && "opacity-60")} />
              ) : (
                <div className="flex h-[640px] items-center justify-center text-[13px] text-muted-foreground">
                  <Loader2 className="mr-2 size-4 animate-spin" /> Loading preview…
                </div>
              )}
            </div>
          </Card>
        </div>
      </Tabs>
    </div>
  );
}

/** A message box with buttons that insert {firstName} etc. at the cursor. */
function PlaceholderText({ id, label, value, onChange, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const insert = (p: string) => {
    const el = ref.current;
    const at = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    onChange(value.slice(0, at) + p + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + p.length, at + p.length);
    });
  };
  return (
    <Field label={label} htmlFor={id} hint={hint ?? "Blank lines start a new paragraph."}>
      <Textarea ref={ref} id={id} rows={10} value={value} maxLength={EMAIL_LIMITS.body} onChange={(e) => onChange(e.target.value)} className="leading-relaxed" />
      <div className="flex flex-wrap items-center gap-1 pt-1">
        <span className="mr-1 text-[11px] text-muted-foreground">Insert:</span>
        {PLACEHOLDERS.map((p) => (
          <button key={p} type="button" onClick={() => insert(p)} className="rounded-md border border-border bg-zinc-50 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 hover:bg-zinc-100">
            {p}
          </button>
        ))}
      </div>
    </Field>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  const shown = useMemo(() => (text.toLowerCase() === value.toLowerCase() ? text : value), [text, value]);
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-border bg-card p-1" />
        <Input
          value={shown}
          maxLength={7}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value);
          }}
          className="font-mono uppercase"
        />
      </div>
    </Field>
  );
}
