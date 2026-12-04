"use client";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Copy, ExternalLink, FilePlus2, Loader2, Lock, Plus, Save, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { slugify } from "@/lib/articles/rules";
import {
  CONTACT_FORM_ID,
  DEFAULT_SIGNUP_LABEL,
  FIELD_TYPES,
  FIELD_TYPE_LABEL,
  FORM_LIMITS,
  REQUIRED_CORE,
  blankForm,
  formProblems,
  hasOptions,
  type CoreField,
  type FieldType,
  type FormDef,
  type FormField,
  type FormSignup,
} from "@/lib/forms/types";
import { deleteForm, saveForm } from "@/lib/admin/form-actions";
import { cn } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin/ui/dropdown-menu";
import { Input } from "@/components/admin/ui/input";
import { Select } from "@/components/admin/ui/select";
import { Switch } from "@/components/admin/ui/switch";
import { Textarea } from "@/components/admin/ui/textarea";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Field, useLeaveWarning, useSaveShortcut } from "@/components/admin/content/form";

const NEW = "__new__";
const qid = () => `q-${Math.random().toString(36).slice(2, 8)}`;

/** Optional fields that fill the enquiry's own columns (shown as such in the inbox). */
const CORE_PRESETS: { core: CoreField; type: FieldType; label: string }[] = [
  { core: "phone", type: "phone", label: "Phone" },
  { core: "business", type: "text", label: "Company" },
  { core: "message", type: "textarea", label: "Message" },
];

function move<T>(list: T[], i: number, by: -1 | 1): T[] {
  const j = i + by;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function FormsView({ initial, siteUrl }: { initial: FormDef[]; siteUrl: string }) {
  const [forms, setForms] = useState(initial);
  const [selected, setSelected] = useState<string>(initial[0]?.id ?? CONTACT_FORM_ID);
  const [draft, setDraft] = useState<FormDef | null>(initial[0] ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();

  const original = selected === NEW ? null : (forms.find((f) => f.id === selected) ?? null);
  const dirty = useMemo(() => !!draft && (selected === NEW || JSON.stringify(strip(draft)) !== JSON.stringify(original ? strip(original) : null)), [draft, original, selected]);
  const problems = useMemo(() => (draft ? formProblems(draft) : []), [draft]);
  useLeaveWarning(dirty);

  const open = (id: string) => {
    if (dirty && !window.confirm("Discard your unsaved changes to this form?")) return;
    setSelected(id);
    setDraft(forms.find((f) => f.id === id) ?? null);
  };

  const newForm = () => {
    if (dirty && !window.confirm("Discard your unsaved changes to this form?")) return;
    let n = 1;
    while (forms.some((f) => f.id === `new-form${n > 1 ? `-${n}` : ""}`)) n++;
    setSelected(NEW);
    setDraft({ ...blankForm(`new-form${n > 1 ? `-${n}` : ""}`, "New form"), sortOrder: forms.length });
  };

  const save = () => {
    if (!draft) return;
    if (problems.length) return void toast.error("Fix these first", { description: problems.slice(0, 3).join(" ") });
    start(async () => {
      const res = await saveForm(draft, original?.id ?? null);
      if (!res.ok || !res.data) return void toast.error("Not saved", { description: res.ok ? undefined : res.error });
      const savedForm = res.data;
      setForms((list) => (original ? list.map((f) => (f.id === original.id ? savedForm : f)) : [...list, savedForm]));
      setSelected(savedForm.id);
      setDraft(savedForm);
      toast.success("Form saved", {
        description: savedForm.id === CONTACT_FORM_ID ? "/contact shows the changes now." : savedForm.isPublished ? `Live at /forms/${savedForm.id}` : "Saved as a draft (not on the website yet).",
      });
    });
  };
  useSaveShortcut(dirty && !pending, save);

  const remove = () =>
    start(async () => {
      if (!original) return;
      const res = await deleteForm(original.id);
      if (!res.ok) return void toast.error("Not deleted", { description: res.error });
      const rest = forms.filter((f) => f.id !== original.id);
      setForms(rest);
      setConfirmDelete(false);
      setSelected(rest[0]?.id ?? CONTACT_FORM_ID);
      setDraft(rest[0] ?? null);
      toast.success("Form deleted", { description: "Its enquiries stay in the inbox." });
    });

  const isContact = draft?.id === CONTACT_FORM_ID && original?.id === CONTACT_FORM_ID;
  const set = (patch: Partial<FormDef>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setField = (id: string, patch: Partial<FormField>) => setDraft((d) => (d ? { ...d, fields: d.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) } : d));
  const addField = (type: FieldType, preset?: (typeof CORE_PRESETS)[number]) =>
    setDraft((d) => {
      if (!d) return d;
      const f: FormField = preset
        ? { id: preset.core, core: preset.core, type: preset.type, label: preset.label, required: false }
        : { id: qid(), type, label: "", required: false, ...(hasOptions(type) ? { options: ["Option 1", "Option 2"] } : {}) };
      // New questions go before the message box, which reads best last.
      const msg = d.fields.findIndex((x) => x.core === "message");
      const at = msg >= 0 && !preset ? msg : d.fields.length;
      return { ...d, fields: [...d.fields.slice(0, at), f, ...d.fields.slice(at)] };
    });
  const pageUrl = draft ? (draft.id === CONTACT_FORM_ID ? "/contact" : `/forms/${draft.id}`) : "";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Forms"
        description="The contact form's options and extra questions, and new forms for the website. Every answer lands in Enquiries."
        meta={dirty ? <Badge variant="warning" dot>Unsaved changes</Badge> : undefined}
        actions={
          <>
            {draft && original && (draft.isPublished || isContact) && (
              <Button variant="outline" asChild>
                <a href={pageUrl} target="_blank" rel="noreferrer">
                  <ExternalLink /> View page
                </a>
              </Button>
            )}
            {dirty && (
              <Button variant="outline" onClick={() => (selected === NEW ? open(forms[0]?.id ?? CONTACT_FORM_ID) : setDraft(original))}>
                <Undo2 /> Discard
              </Button>
            )}
            <Button onClick={save} disabled={!dirty || pending} title="Save (⌘S)">
              {pending ? <Loader2 className="animate-spin" /> : <Save />} {selected === NEW ? "Create form" : "Save changes"}
            </Button>
          </>
        }
        className="mb-0"
      />

      <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="p-2">
          <ul className="space-y-0.5">
            {forms.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => open(f.id)}
                  className={cn("flex w-full flex-col rounded-lg px-3 py-2 text-left transition-colors", selected === f.id ? "bg-zinc-100" : "hover:bg-zinc-50")}
                >
                  <span className="flex items-center gap-2 text-[13px] font-medium">
                    <span className="truncate">{f.name}</span>
                    {f.id !== CONTACT_FORM_ID && !f.isPublished && <Badge variant="outline">Draft</Badge>}
                  </span>
                  <span className="truncate text-[12px] text-muted-foreground">{f.id === CONTACT_FORM_ID ? "/contact" : `/forms/${f.id}`}</span>
                </button>
              </li>
            ))}
            {selected === NEW && (
              <li className="rounded-lg bg-zinc-100 px-3 py-2 text-[13px] font-medium">
                {draft?.name || "New form"} <span className="text-[12px] font-normal text-muted-foreground">(not saved)</span>
              </li>
            )}
          </ul>
          <Button variant="ghost" size="sm" className="mt-1 w-full justify-start" onClick={newForm}>
            <FilePlus2 /> New form
          </Button>
        </Card>

        {draft ? (
          <div className="flex min-w-0 flex-col gap-5">
            {dirty && problems.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
                <p className="font-medium">Before saving:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {problems.slice(0, 6).map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}

            <Card className="space-y-4 p-5">
              {isContact ? (
                <p className="rounded-lg bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-600">
                  The contact form keeps the /contact page&apos;s design. Its heading, field labels and button text are edited under <span className="font-medium">Page copy → Contact</span>. Here: the
                  &quot;interested in&quot; options, extra questions and who gets the notifications.
                </p>
              ) : (
                <>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Name" htmlFor="f-name" hint="Shown in the inbox and in notification emails.">
                      <Input
                        id="f-name"
                        value={draft.name}
                        maxLength={80}
                        onChange={(e) => {
                          const name = e.target.value;
                          // A new form's address follows its name until it's saved.
                          set(original ? { name } : { name, id: slugify(name).slice(0, 60).replace(/-+$/, "") || draft.id, heading: draft.heading === draft.name ? name : draft.heading });
                        }}
                      />
                    </Field>
                    <Field label="Web address" htmlFor="f-id" hint={original && draft.id !== original.id ? "Changing it breaks links to the old address." : undefined} tone={original && draft.id !== original.id ? "warn" : "muted"}>
                      <div className="flex items-center rounded-lg border border-input bg-card focus-within:ring-2 focus-within:ring-ring/30">
                        <span className="pl-3 text-[13px] text-muted-foreground">/forms/</span>
                        <input
                          id="f-id"
                          value={draft.id}
                          maxLength={60}
                          onChange={(e) => set({ id: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
                          className="h-10 min-w-0 flex-1 bg-transparent pr-3 text-[14px] outline-none"
                        />
                      </div>
                    </Field>
                  </div>
                  <Field label="Heading" htmlFor="f-heading">
                    <Input id="f-heading" value={draft.heading} maxLength={120} onChange={(e) => set({ heading: e.target.value })} />
                  </Field>
                  <Field label="Intro (optional)" htmlFor="f-intro" hint="A short paragraph under the heading.">
                    <Textarea id="f-intro" rows={3} value={draft.intro} maxLength={2000} onChange={(e) => set({ intro: e.target.value })} />
                  </Field>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Button text" htmlFor="f-submit">
                      <Input id="f-submit" value={draft.submitLabel} maxLength={40} onChange={(e) => set({ submitLabel: e.target.value })} />
                    </Field>
                    <Field label="After sending, show" htmlFor="f-success">
                      <Input id="f-success" value={draft.successMessage} maxLength={500} onChange={(e) => set({ successMessage: e.target.value })} />
                    </Field>
                  </div>
                </>
              )}
              <Field label="Send this form's enquiries to (optional)" htmlFor="f-notify" hint="Comma-separated. Empty: the addresses on the Emails page.">
                <Input
                  id="f-notify"
                  value={draft.notifyTo.join(", ")}
                  placeholder="Default recipients"
                  onChange={(e) =>
                    set({
                      notifyTo: e.target.value
                        .split(/[,;]+/)
                        .map((x) => x.trim())
                        .filter((x, i, a) => x || i === a.length - 1),
                    })
                  }
                  onBlur={() => set({ notifyTo: draft.notifyTo.filter(Boolean) })}
                />
              </Field>
              <div className="space-y-3 border-t border-border pt-4">
                <Field label="Mailing-list sign-up" hint="People on a list can be picked out in Sales → Marketing → Bulk email.">
                  <Select value={draft.signup.mode} onValueChange={(v) => set({ signup: { ...draft.signup, mode: v as FormSignup["mode"], list: draft.signup.list || (v === "always" ? draft.name : "Newsletter") } })}>
                    <option value="off">Off</option>
                    <option value="checkbox">A &quot;keep me updated&quot; box people can tick</option>
                    <option value="always">Everyone who sends it joins (campaign sign-up form)</option>
                  </Select>
                </Field>
                {draft.signup.mode !== "off" && (
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="List / campaign name" htmlFor="f-list" hint="E.g. Newsletter, Winter webinar 2027.">
                      <Input id="f-list" value={draft.signup.list} maxLength={60} onChange={(e) => set({ signup: { ...draft.signup, list: e.target.value } })} />
                    </Field>
                    {draft.signup.mode === "checkbox" && (
                      <Field label="Box text" htmlFor="f-optin">
                        <Input id="f-optin" value={draft.signup.label} maxLength={200} placeholder={DEFAULT_SIGNUP_LABEL} onChange={(e) => set({ signup: { ...draft.signup, label: e.target.value } })} />
                      </Field>
                    )}
                  </div>
                )}
              </div>
              {!isContact && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <label className="flex items-center gap-2.5 text-[13px]">
                    <Switch checked={draft.isPublished} onCheckedChange={(v) => set({ isPublished: v })} />
                    {draft.isPublished ? "Published: anyone with the link can send it" : "Draft: not on the website"}
                  </label>
                  {original && original.isPublished && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${siteUrl}/forms/${original.id}`);
                        toast.success("Link copied", { description: "Use it in a button, an email or a page." });
                      }}
                    >
                      <Copy /> Copy link
                    </Button>
                  )}
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
                <div>
                  <h3 className="text-[14px] font-semibold">Questions</h3>
                  <p className="text-[12px] text-muted-foreground">{draft.fields.length} on this form · answers show on the enquiry in the inbox</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" disabled={draft.fields.length >= FORM_LIMITS.fields}>
                      <Plus /> Add question
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Question type</DropdownMenuLabel>
                    {FIELD_TYPES.map((t) => (
                      <DropdownMenuItem key={t} onSelect={() => addField(t)}>
                        {FIELD_TYPE_LABEL[t]}
                      </DropdownMenuItem>
                    ))}
                    {!isContact && CORE_PRESETS.some((p) => !draft.fields.some((f) => f.core === p.core)) && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Standard (own column in the inbox)</DropdownMenuLabel>
                        {CORE_PRESETS.filter((p) => !draft.fields.some((f) => f.core === p.core)).map((p) => (
                          <DropdownMenuItem key={p.core} onSelect={() => addField(p.type, p)}>
                            {p.label}
                          </DropdownMenuItem>
                        ))}
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <ol className="divide-y divide-border">
                {draft.fields.map((f, i) => (
                  <QuestionRow
                    key={f.id}
                    field={f}
                    index={i}
                    count={draft.fields.length}
                    locked={isContact && !!f.core}
                    onChange={(patch) => setField(f.id, patch)}
                    onMove={(by) => set({ fields: move(draft.fields, i, by) })}
                    onRemove={() => set({ fields: draft.fields.filter((x) => x.id !== f.id) })}
                  />
                ))}
              </ol>
            </Card>

            {original && !isContact && (
              <div className="flex justify-end">
                <Button variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmDelete(true)}>
                  <Trash2 /> Delete form
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Card className="p-10 text-center text-[13px] text-muted-foreground">Choose a form, or create a new one.</Card>
        )}
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete &quot;{original?.name}&quot;?</DialogTitle>
            <DialogDescription>/forms/{original?.id} stops working. Enquiries already sent through it stay in the inbox.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={pending} onClick={remove}>
              <Trash2 /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Compare without server-only fields. */
const strip = (f: FormDef) => ({ ...f, updatedAt: undefined });

function QuestionRow({
  field: f,
  index,
  count,
  locked,
  onChange,
  onMove,
  onRemove,
}: {
  field: FormField;
  index: number;
  count: number;
  /** A contact-form field whose label lives in the page copy. */
  locked: boolean;
  onChange: (patch: Partial<FormField>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const fixed = !!f.core && REQUIRED_CORE.includes(f.core);
  const optionsOnly = locked && f.core === "interests";
  const head = (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)} className="rounded p-1 text-muted-foreground hover:text-foreground disabled:opacity-30">
        <ArrowUp className="size-4" />
      </button>
      <button type="button" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)} className="rounded p-1 text-muted-foreground hover:text-foreground disabled:opacity-30">
        <ArrowDown className="size-4" />
      </button>
    </div>
  );

  if (locked && !optionsOnly) {
    return (
      <li className="flex items-center gap-3 px-5 py-3 text-[13px]">
        <Lock className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">
          {f.label}
          {f.required && " *"}
        </span>
        <span className="text-[12px] text-muted-foreground">{FIELD_TYPE_LABEL[f.type]} · label in Page copy</span>
      </li>
    );
  }

  return (
    <li className="space-y-3 px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        {!locked && head}
        <div className="min-w-0 flex-1 space-y-3">
          {optionsOnly ? (
            <p className="flex items-center gap-2 text-[13px] font-medium">
              <Lock className="size-3.5 text-muted-foreground" /> {f.label} *<span className="font-normal text-muted-foreground">· label in Page copy; options below</span>
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
              <Input value={f.label} placeholder="Question" aria-label="Question" maxLength={FORM_LIMITS.label} onChange={(e) => onChange({ label: e.target.value })} />
              {f.core ? (
                <div className="flex h-10 items-center rounded-lg border border-border bg-zinc-50 px-3 text-[13px] text-muted-foreground">{FIELD_TYPE_LABEL[f.type]}</div>
              ) : (
                <Select
                  value={f.type}
                  aria-label="Question type"
                  onValueChange={(v) => {
                    const type = v as FieldType;
                    onChange({ type, options: hasOptions(type) ? (f.options?.length ? f.options : ["Option 1", "Option 2"]) : undefined });
                  }}
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {FIELD_TYPE_LABEL[t]}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          )}

          {hasOptions(f.type) && (
            <Field label="Options, one per line" hint={`${(f.options ?? []).filter((o) => o.trim()).length} options`}>
              <Textarea
                rows={Math.min(10, Math.max(3, (f.options ?? []).length + 1))}
                value={(f.options ?? []).join("\n")}
                onChange={(e) => onChange({ options: e.target.value.split("\n").slice(0, FORM_LIMITS.options) })}
                onBlur={() => onChange({ options: (f.options ?? []).map((o) => o.trim()).filter(Boolean) })}
              />
            </Field>
          )}

          {!optionsOnly && (
            <div className="grid gap-3 md:grid-cols-2">
              {!hasOptions(f.type) && f.type !== "date" && (
                <Input value={f.placeholder ?? ""} placeholder="Placeholder (optional)" aria-label="Placeholder" maxLength={FORM_LIMITS.placeholder} onChange={(e) => onChange({ placeholder: e.target.value })} />
              )}
              <Input value={f.help ?? ""} placeholder="Help text under the question (optional)" aria-label="Help text" maxLength={FORM_LIMITS.help} onChange={(e) => onChange({ help: e.target.value })} />
            </div>
          )}
        </div>
      </div>
      {!optionsOnly && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pl-0 text-[13px] md:pl-[60px]">
          <label className="flex items-center gap-2">
            <Switch checked={f.required} disabled={fixed} onCheckedChange={(v) => onChange({ required: v })} /> Required
          </label>
          {f.type !== "textarea" && f.type !== "checkboxes" && f.type !== "radio" && (
            <label className="flex items-center gap-2" title="Two half-width questions sit side by side on wide screens.">
              <Switch checked={!!f.half} onCheckedChange={(v) => onChange({ half: v })} /> Half width
            </label>
          )}
          {f.core && <span className="text-[12px] text-muted-foreground">{fixed ? "Every form needs this" : "Saved in its own inbox column"}</span>}
          {!fixed && (
            <Button variant="ghost" size="sm" className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={onRemove}>
              <Trash2 /> Remove
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
