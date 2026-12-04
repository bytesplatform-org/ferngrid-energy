"use client";
import { useEffect, useState, useTransition } from "react";
import { ChevronDown, ExternalLink, FileText, Loader2, MailCheck, Send, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { SITE } from "@/lib/content";
import type { EnquiryRecord } from "@/lib/enquiries/types";
import { fillPlaceholders, type EmailTemplate } from "@/lib/email/settings";
import { listEnquiryReplies, replyToEnquiry, type EnquiryReply } from "@/lib/admin/enquiry-actions";
import { formatDateTime, relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/admin/ui/dropdown-menu";
import { Tooltip } from "@/components/admin/ui/tooltip";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Textarea } from "@/components/admin/ui/textarea";

const BUILT_IN: EmailTemplate = {
  id: "built-in",
  name: "Thank you",
  subject: `Re: your enquiry to ${SITE.shortName}`,
  body: `Hi {firstName},\n\nThank you for contacting ${SITE.shortName}.\n\n\n\nBest regards,\n${SITE.shortName}`,
  sortOrder: 0,
};
/** Two or more empty lines in a row: a gap the template leaves for you to write in. */
const hasGap = (text: string) => /\n[ \t]*\n[ \t]*\n[ \t]*\n/.test(text);

/** Replies already sent from the admin, newest first. Reloads when `version` changes. */
export function ReplyHistory({ enquiryId, version, extra }: { enquiryId: string; version: number; extra: EnquiryReply[] }) {
  const [loaded, setLoaded] = useState<{ id: string; items: EnquiryReply[] } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listEnquiryReplies(enquiryId).then((res) => {
      if (live && res.ok) setLoaded({ id: enquiryId, items: res.data ?? [] });
    });
    return () => {
      live = false;
    };
  }, [enquiryId, version]);

  const fetched = loaded?.id === enquiryId ? loaded.items : null;
  const items = [...extra.filter((x) => !fetched?.some((f) => f.id === x.id)), ...(fetched ?? [])];
  if (!fetched && !extra.length) return null;
  if (!items.length) return null;

  return (
    <section>
      <h3 className="mb-2.5 text-[13px] font-semibold">Replies sent</h3>
      <ol className="space-y-2">
        {items.map((r) => (
          <li key={r.id} className="rounded-xl border border-border">
            <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left" aria-expanded={open === r.id}>
              <MailCheck className="mt-0.5 size-4 shrink-0 text-brand-strong" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{r.subject}</span>
                <span className="block truncate text-[12px] text-muted-foreground">
                  {relativeTime(r.createdAt)}
                  {r.sentByEmail && ` · by ${r.sentByEmail}`}
                </span>
              </span>
            </button>
            {open === r.id && (
              <div className="border-t border-border px-4 py-3">
                <p className="mb-2 text-[11px] text-muted-foreground">
                  To {r.toEmail} · {formatDateTime(r.createdAt)}
                </p>
                <p className="whitespace-pre-line text-[13px] leading-relaxed">{r.body}</p>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Writes and sends a reply from the admin panel: it goes out from the website's
 * address in the FernGrid email template, with the visitor's message quoted
 * underneath. Their answer lands in the team inbox, which also gets a copy.
 * Saved replies (Emails page) fill the subject and message; {firstName} etc.
 * are filled in for this enquiry.
 */
export function ReplyDialog({
  enquiry,
  formName,
  templates,
  open,
  onOpenChange,
  onSent,
}: {
  enquiry: EnquiryRecord;
  formName?: string;
  templates: EmailTemplate[];
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSent: (reply: EnquiryReply) => void;
}) {
  const list = templates.length ? templates : [BUILT_IN];
  const fill = (t: string) => fillPlaceholders(t, { firstName: enquiry.firstName, lastName: enquiry.lastName, company: enquiry.company, email: enquiry.email, form: formName });
  const [chosen, setChosen] = useState(list[0]);
  const [subject, setSubject] = useState(() => fill(list[0].subject));
  const [message, setMessage] = useState(() => fill(list[0].body));
  const [pending, start] = useTransition();
  const base = fill(chosen.body);
  // A template with a gap to write in can't go out unchanged; a complete one can.
  const untouched = hasGap(base) && message.trim() === base.trim();
  const mailto = `mailto:${enquiry.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  const blocked = pending ? "Sending…" : !subject.trim() ? "Add a subject first." : untouched ? "Write your reply first: the message is still the template's text." : !message.trim() ? "Write a message first." : null;

  const use = (t: EmailTemplate) => {
    const edited = message.trim() !== base.trim();
    if (edited && !window.confirm(`Replace what you've written with "${t.name}"?`)) return;
    setChosen(t);
    setSubject(fill(t.subject));
    setMessage(fill(t.body));
  };

  const send = () =>
    start(async () => {
      const res = await replyToEnquiry(enquiry.id, { subject, message });
      if (!res.ok) {
        toast.error("Reply not sent", { description: res.error });
        return;
      }
      toast.success(`Reply sent to ${enquiry.email}`, { description: `A copy went to ${SITE.email}.` });
      onSent(res.data!);
      setChosen(list[0]);
      setSubject(fill(list[0].subject));
      setMessage(fill(list[0].body));
      onOpenChange(false);
    });

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Reply to {enquiry.firstName}</DialogTitle>
          <DialogDescription>
            Sent from the website&apos;s address in the FernGrid email design, with {enquiry.firstName}&apos;s message quoted underneath. Their answer comes back to {SITE.email}, which also gets a copy.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label className="text-[12px] text-muted-foreground">To</Label>
              <div className="truncate rounded-md border border-input bg-zinc-50 px-3 py-2 text-sm">{enquiry.email}</div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-[38px]">
                  <FileText /> {chosen.name}
                  <ChevronDown className="text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Start from a template</DropdownMenuLabel>
                {list.map((t) => (
                  <DropdownMenuItem key={t.id} onSelect={() => use(t)} className="flex-col items-start gap-0">
                    <span className="font-medium">{t.name}</span>
                    <span className="w-full truncate text-[12px] text-muted-foreground">{fill(t.subject)}</span>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <a href="/admin/emails" target="_blank" rel="noreferrer">
                    <Settings2 /> Edit templates
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reply-subject" className="text-[12px] text-muted-foreground">
              Subject
            </Label>
            <Input id="reply-subject" value={subject} maxLength={200} onChange={(ev) => setSubject(ev.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reply-message" className="text-[12px] text-muted-foreground">
              Message
            </Label>
            <Textarea
              id="reply-message"
              value={message}
              maxLength={10_000}
              rows={12}
              onChange={(ev) => setMessage(ev.target.value)}
              onKeyDown={(ev) => {
                if ((ev.metaKey || ev.ctrlKey) && ev.key === "Enter" && !blocked) send();
              }}
              className="leading-relaxed"
            />
            {untouched ? (
              <p className="text-[12px] font-medium text-amber-700">Write your reply in the empty space above; Send reply turns on once the message has changed.</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">Blank lines start a new paragraph. ⌘↵ sends.</p>
            )}
          </div>
        </div>
        <DialogFooter className="flex-wrap sm:justify-between">
          <Button variant="ghost" size="sm" asChild>
            <a href={mailto}>
              <ExternalLink /> Use my email app instead
            </a>
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            {blocked && !pending ? (
              // A disabled button gets no hover, so the reason sits on a wrapper.
              <Tooltip content={blocked}>
                <span tabIndex={0} className="inline-flex cursor-not-allowed rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40" aria-label={`Send reply (unavailable): ${blocked}`}>
                  <Button disabled className="pointer-events-none">
                    <Send /> Send reply
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button onClick={send} disabled={pending}>
                {pending ? <Loader2 className="animate-spin" /> : <Send />} Send reply
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
