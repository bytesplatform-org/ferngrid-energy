"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  ClipboardList,
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  Globe,
  Kanban,
  Loader2,
  Mail,
  MailWarning,
  Phone,
  Reply,
  RotateCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ENQUIRY_STATUSES, INTEREST_OPTIONS, STATUS_LABEL, fullName, type EnquiryRecord, type EnquiryStatus } from "@/lib/enquiries/types";
import { deleteEnquiry, resendEnquiryNotification, saveEnquiryNotes, type EnquiryReply } from "@/lib/admin/enquiry-actions";
import { useAdmin } from "@/lib/admin/store";
import { REPLY_WITHIN_HOURS, followUpPreset, replyDueAt } from "@/lib/enquiries/deadline";
import { cn, formatDateTime, relativeTime } from "@/lib/admin/utils";
import { PACKAGES, packageForInterests } from "@/lib/admin/sales";
import { convertEnquiry } from "@/lib/admin/sales-actions";
import { areaLocked } from "@/lib/admin/plans";
import { usePlan } from "@/components/admin/shell/plan";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/admin/ui/sheet";
import { Textarea } from "@/components/admin/ui/textarea";
import { Avatar } from "@/components/admin/shared/avatar";
import { DeadlineChip } from "./deadline";
import type { EmailTemplate } from "@/lib/email/settings";
import { ReplyDialog, ReplyHistory } from "./reply";
import { StatusBadge } from "./status";

function Row({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string }>; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="w-24 shrink-0 text-[13px] text-muted-foreground">{label}</div>
      <div className="min-w-0 flex-1 text-[13px]">{children}</div>
    </div>
  );
}

/** Interest labels → their positions in the form, for the sales pipeline. */
const interestIndexes = (labels: string[]) => labels.map((l) => INTEREST_OPTIONS.indexOf(l)).filter((i) => i >= 0);

/** One enquiry: details, status, internal notes, reply, convert to a deal, delete. Changes are saved in Supabase. */
export function EnquirySheet({
  enquiry,
  formName,
  templates,
  now,
  onClose,
  onStatus,
  onFollowUp,
}: {
  enquiry: EnquiryRecord | null;
  formName?: string;
  templates: EmailTemplate[];
  now: number;
  onClose: () => void;
  /** Status and follow-up changes go through the inbox, so they show at once there too. */
  onStatus: (status: EnquiryStatus) => void;
  onFollowUp: (at: string | null) => void;
}) {
  const { sales } = useAdmin();
  const router = useRouter();
  const plan = usePlan();
  const [confirm, setConfirm] = useState(false);
  const [notes, setNotes] = useState(enquiry?.notes ?? "");
  const [pending, start] = useTransition();
  const [replying, setReplying] = useState(false);
  const [sentReplies, setSentReplies] = useState<EnquiryReply[]>([]);
  const e = enquiry;
  const deal = e ? sales.deals.find((d) => d.enquiryId === e.id) : undefined;
  const notesChanged = (e?.notes ?? "") !== notes.trim();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string, after?: () => void, failure = "Not saved") =>
    start(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(failure, { description: res.error });
        return;
      }
      toast.success(success);
      after?.();
      router.refresh();
    });

  return (
    <>
      <Sheet open={!!e} onOpenChange={(o) => !o && onClose()}>
        <SheetContent aria-describedby={undefined}>
          {e && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3">
                  <Avatar name={fullName(e)} size="lg" />
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-[17px]">{fullName(e)}</SheetTitle>
                    <SheetDescription className="truncate">{e.company ?? e.email}</SheetDescription>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
                  <StatusBadge status={e.status} /> Received {relativeTime(e.createdAt)}
                  {!e.emailSent && (
                    <span
                      className="inline-flex items-center gap-1 text-amber-700"
                      title="The notification email to the team wasn't sent (email not set up, or it failed); the enquiry is only here."
                    >
                      <MailWarning className="size-3.5" /> No notification email
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => resendEnquiryNotification(e.id), "Notification sent to the team", undefined, "Email not sent")}
                        className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium underline-offset-2 hover:bg-amber-50 hover:underline disabled:opacity-60"
                      >
                        <RotateCw className="size-3" /> Send again
                      </button>
                    </span>
                  )}
                </div>
              </SheetHeader>

              <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-6 py-5">
                <section>
                  <h3 className="mb-2.5 text-[13px] font-semibold">Status</h3>
                  <div role="group" aria-label="Status" className="inline-flex items-center gap-0.5 rounded-xl border border-border bg-card p-1">
                    {ENQUIRY_STATUSES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={e.status === s}
                        onClick={() => e.status !== s && onStatus(s)}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors disabled:opacity-60",
                          e.status === s ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {e.status === s && <Check className="size-3.5" />}
                        {STATUS_LABEL[s]}
                      </button>
                    ))}
                  </div>
                </section>

                <FollowUp enquiry={e} now={now} onChange={onFollowUp} />

                <section className="divide-y divide-zinc-100">
                  <Row icon={Mail} label="Email">
                    <a href={`mailto:${e.email}`} className="text-brand-strong hover:underline">
                      {e.email}
                    </a>
                  </Row>
                  <Row icon={Phone} label="Phone">
                    {e.phone ? (
                      <a href={`tel:${e.phone.replace(/[^+\d]/g, "")}`} className="hover:underline">
                        {e.phone}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">Not given</span>
                    )}
                  </Row>
                  <Row icon={Building2} label="Company">
                    {e.company ?? <span className="text-muted-foreground">Not given</span>}
                  </Row>
                  <Row icon={CalendarDays} label="Received">
                    {formatDateTime(e.createdAt)}
                  </Row>
                  {e.formId !== "contact" && (
                    <Row icon={ClipboardList} label="Form">
                      {formName ?? e.formId}
                    </Row>
                  )}
                  {e.sourcePage && (
                    <Row icon={Globe} label="Sent from">
                      {e.sourcePage}
                    </Row>
                  )}
                </section>

                {e.answers.length > 0 && (
                  <section>
                    <h3 className="mb-2.5 text-[13px] font-semibold">Answers</h3>
                    <dl className="divide-y divide-zinc-100 rounded-xl border border-border">
                      {e.answers.map((a, i) => (
                        <div key={i} className="px-4 py-2.5">
                          <dt className="text-[12px] text-muted-foreground">{a.label}</dt>
                          <dd className="mt-0.5 whitespace-pre-line text-[13px]">{a.value || <span className="text-muted-foreground">Not answered</span>}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                {e.interests.length > 0 && (
                  <section>
                    <h3 className="mb-2.5 text-[13px] font-semibold">Interested in</h3>
                    <ul className="space-y-2">
                      {e.interests.map((i) => (
                        <li key={i} className="flex items-start gap-2.5 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px] leading-snug">
                          <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded bg-brand text-brand-foreground">
                            <Check className="size-3" />
                          </span>
                          {i}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section>
                  <h3 className="mb-2.5 text-[13px] font-semibold">Message</h3>
                  {e.message ? (
                    <p className="whitespace-pre-line rounded-xl border border-border px-4 py-3 text-[14px] leading-relaxed">{e.message}</p>
                  ) : (
                    <p className="text-[13px] text-muted-foreground">No additional message.</p>
                  )}
                </section>

                <ReplyHistory enquiryId={e.id} version={sentReplies.length} extra={sentReplies} />

                <section>
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-[13px] font-semibold">Internal notes</h3>
                    <span className="text-[11px] text-muted-foreground">Only visible in the admin</span>
                  </div>
                  <Textarea
                    value={notes}
                    onChange={(ev) => setNotes(ev.target.value)}
                    maxLength={10_000}
                    rows={4}
                    placeholder="Call notes, next steps, who's following up…"
                    aria-label="Internal notes"
                  />
                  <div className="mt-2 flex justify-end">
                    <Button size="sm" variant="outline" disabled={!notesChanged || pending} onClick={() => run(() => saveEnquiryNotes(e.id, notes), "Notes saved")}>
                      {pending ? <Loader2 className="animate-spin" /> : <Save />} Save notes
                    </Button>
                  </div>
                </section>
              </div>

              {!areaLocked(plan, "sales") && (
                <div className="flex flex-wrap items-center gap-3 border-t border-border bg-primary-soft/50 px-6 py-3">
                  <Kanban className="size-4 text-brand-strong" />
                  <p className="min-w-0 flex-1 text-[13px]">
                    {deal ? (
                      <>
                        In the pipeline as a <span className="font-medium">{PACKAGES[deal.package].label}</span> deal.
                      </>
                    ) : (
                      <>
                        Suggested package: <span className="font-medium">{PACKAGES[packageForInterests(interestIndexes(e.interests))].label}</span>.
                      </>
                    )}
                  </p>
                  {deal ? (
                    <Button size="sm" variant="outline" onClick={() => router.push(`/admin/pipeline?deal=${deal.id}`)}>
                      View deal <ArrowRight />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => {
                        const id = convertEnquiry(
                          {
                            id: e.id,
                            firstName: e.firstName,
                            lastName: e.lastName,
                            email: e.email,
                            phone: e.phone ?? "",
                            business: e.company ?? "",
                            interests: interestIndexes(e.interests),
                            message: e.message ?? "",
                          },
                          sales,
                        );
                        toast.success("Added to the pipeline");
                        router.push(`/admin/pipeline?deal=${id}`);
                      }}
                    >
                      <Kanban /> Convert to deal
                    </Button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-4">
                <Button onClick={() => setReplying(true)}>
                  <Reply /> Reply
                </Button>
                <Button variant="ghost" className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirm(true)}>
                  <Trash2 /> Delete
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {e && (
        <ReplyDialog
          key={e.id}
          enquiry={e}
          formName={formName}
          templates={templates}
          open={replying}
          onOpenChange={setReplying}
          onSent={(reply) => {
            setSentReplies((list) => [reply, ...list]);
            router.refresh();
          }}
        />
      )}

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this enquiry?</DialogTitle>
            <DialogDescription>{e ? `${fullName(e)}'s enquiry is removed from the database. This can't be undone.` : ""}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                e &&
                run(
                  () => deleteEnquiry(e.id),
                  "Enquiry deleted",
                  () => {
                    setConfirm(false);
                    onClose();
                  },
                )
              }
            >
              <Trash2 /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Local "YYYY-MM-DDTHH:mm" for a datetime-local input. */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The reply deadline (new enquiries) and a follow-up date the team picks. */
function FollowUp({ enquiry: e, now, onChange }: { enquiry: EnquiryRecord; now: number; onChange: (at: string | null) => void }) {
  const closed = e.status === "closed";
  const presets = [
    ["tomorrow", "Tomorrow"],
    ["3days", "In 3 days"],
    ["nextWeek", "Next Monday"],
  ] as const;
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold">Deadline</h3>
        <DeadlineChip enquiry={e} now={now} />
      </div>
      {e.status === "new" && (
        <p className="mb-3 flex items-center gap-2 text-[13px] text-muted-foreground">
          <AlarmClock className="size-4 shrink-0" />
          Reply within {REPLY_WITHIN_HOURS} hours: by {formatDateTime(replyDueAt(e))}.
        </p>
      )}
      {closed ? (
        <p className="text-[13px] text-muted-foreground">Closed enquiries have no deadline. Reopen it to set a follow-up.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <CalendarClock className="mr-1 size-4 text-muted-foreground" />
            <span className="mr-1 text-[13px] text-muted-foreground">Follow up</span>
            {presets.map(([k, label]) => (
              <Button key={k} size="sm" variant="outline" className="h-7 rounded-lg px-2.5 text-[12px]" onClick={() => onChange(followUpPreset(k, now))}>
                {label}
              </Button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="datetime-local"
              aria-label="Follow-up date and time"
              value={e.followUpAt ? toLocalInput(e.followUpAt) : ""}
              onChange={(ev) => {
                const v = ev.target.value;
                if (!v) return;
                const t = new Date(v);
                if (!Number.isNaN(t.getTime())) onChange(t.toISOString());
              }}
              className="h-8 rounded-lg border border-border bg-card px-2.5 text-[13px] tabular outline-none focus-visible:ring-2 focus-visible:ring-brand"
            />
            {e.followUpAt && (
              <Button size="sm" variant="ghost" className="h-8 text-[12px] text-muted-foreground" onClick={() => onChange(null)}>
                <X /> Clear
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
