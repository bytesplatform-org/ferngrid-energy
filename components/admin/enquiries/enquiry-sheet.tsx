"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, CalendarDays, Check, Kanban, Mail, MailOpen, Phone, Reply, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { fullName, INTERESTS, type Enquiry } from "@/lib/admin/enquiries";
import { deleteEnquiry, setEnquiryStatus, useAdmin } from "@/lib/admin/store";
import { formatDateTime, relativeTime } from "@/lib/admin/utils";
import { PACKAGES, packageForInterests } from "@/lib/admin/sales";
import { convertEnquiry } from "@/lib/admin/sales-actions";
import { areaLocked } from "@/lib/admin/plans";
import { usePlan } from "@/components/admin/shell/plan";
import { Button } from "@/components/admin/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/admin/ui/sheet";
import { Avatar } from "@/components/admin/shared/avatar";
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

export function EnquirySheet({ enquiry, onClose }: { enquiry: Enquiry | null; onClose: () => void }) {
  const { content, sales } = useAdmin();
  const router = useRouter();
  const plan = usePlan();
  const deal = enquiry ? sales.deals.find((d) => d.enquiryId === enquiry.id) : undefined;
  const [confirm, setConfirm] = useState(false);
  const e = enquiry;

  const replyHref = e
    ? `mailto:${e.email}?subject=${encodeURIComponent(`Re: your enquiry to ${content.site.shortName}`)}&body=${encodeURIComponent(`Hi ${e.firstName},\n\nThank you for contacting ${content.site.shortName}.\n\n`)}`
    : "#";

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
                    <SheetDescription className="truncate">{e.business}</SheetDescription>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[12px] text-muted-foreground">
                  <StatusBadge status={e.status} /> Received {relativeTime(e.receivedAt)}
                </div>
              </SheetHeader>

              <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-6 py-5">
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
                  <Row icon={Building2} label="Business">
                    {e.business}
                  </Row>
                  <Row icon={CalendarDays} label="Received">
                    {formatDateTime(e.receivedAt)}
                  </Row>
                </section>

                <section>
                  <h3 className="mb-2.5 text-[13px] font-semibold">Interested in</h3>
                  <ul className="space-y-2">
                    {e.interests.map((i) => (
                      <li key={i} className="flex items-start gap-2.5 rounded-xl bg-zinc-50 px-3 py-2.5 text-[13px] leading-snug">
                        <span className="mt-px flex size-4 shrink-0 items-center justify-center rounded bg-brand text-brand-foreground">
                          <Check className="size-3" />
                        </span>
                        {INTERESTS[i]}
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h3 className="mb-2.5 text-[13px] font-semibold">Message</h3>
                  {e.message ? (
                    <p className="whitespace-pre-line rounded-xl border border-border px-4 py-3 text-[14px] leading-relaxed">{e.message}</p>
                  ) : (
                    <p className="text-[13px] text-muted-foreground">No additional message.</p>
                  )}
                </section>
              </div>

              {!areaLocked(plan, "sales") && (
                <div className="flex flex-wrap items-center gap-3 border-t border-border bg-primary-soft/50 px-6 py-3">
                  <Kanban className="size-4 text-brand-strong" />
                  <p className="min-w-0 flex-1 text-[13px]">
                    {deal ? (
                      <>In the pipeline as a <span className="font-medium">{PACKAGES[deal.package].label}</span> deal.</>
                    ) : (
                      <>
                        Suggested package: <span className="font-medium">{PACKAGES[packageForInterests(e.interests)].label}</span>, from what they ticked.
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
                        const id = convertEnquiry(e, sales);
                        toast.success("Added to the pipeline", { description: `${e.business} · ${PACKAGES[packageForInterests(e.interests)].label}` });
                        router.push(`/admin/pipeline?deal=${id}`);
                      }}
                    >
                      <Kanban /> Convert to deal
                    </Button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-border px-6 py-4">
                <Button asChild>
                  <a
                    href={replyHref}
                    onClick={() => {
                      setEnquiryStatus(e.id, "replied");
                      toast.success("Marked as replied", { description: `Your email app opens a reply to ${e.firstName}.` });
                    }}
                  >
                    <Reply /> Reply by email
                  </a>
                </Button>
                {e.status !== "replied" && (
                  <Button variant="outline" onClick={() => setEnquiryStatus(e.id, "replied")}>
                    <Check /> Mark replied
                  </Button>
                )}
                {e.status !== "new" && (
                  <Button variant="outline" onClick={() => setEnquiryStatus(e.id, "new")}>
                    <MailOpen /> Mark unread
                  </Button>
                )}
                <Button variant="ghost" className="ml-auto text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirm(true)}>
                  <Trash2 /> Delete
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this enquiry?</DialogTitle>
            <DialogDescription>{e ? `${fullName(e)} from ${e.business} will be removed from the inbox.` : ""}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (e) deleteEnquiry(e.id);
                setConfirm(false);
                onClose();
                toast.success("Enquiry deleted");
              }}
            >
              <Trash2 /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
