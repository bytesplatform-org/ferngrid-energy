"use client";
import { ENQUIRY_STATUSES, STATUS_LABEL, fullName, interestShort, type EnquiryRecord, type EnquiryStatus } from "@/lib/enquiries/types";
import { urgentFirst } from "@/lib/enquiries/deadline";
import { cn, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Avatar } from "@/components/admin/shared/avatar";
import { DeadlineChip } from "./deadline";
import { useCardDrag } from "./gestures";

const TONE: Record<EnquiryStatus, string> = { new: "bg-amber-400", contacted: "bg-slate-400", closed: "bg-emerald-500" };
const HINT: Record<EnquiryStatus, string> = {
  new: "Waiting for a first reply",
  contacted: "Replied; waiting on them or a follow-up",
  closed: "Done",
};

/**
 * The inbox as three columns. Drag a card to another column to change its
 * status (press and hold on a phone), or focus it and use ← →.
 */
export function EnquiryBoard({
  enquiries,
  now,
  onOpen,
  onMove,
}: {
  enquiries: EnquiryRecord[];
  now: number;
  onOpen: (id: string) => void;
  onMove: (e: EnquiryRecord, to: EnquiryStatus) => void;
}) {
  const byId = new Map(enquiries.map((e) => [e.id, e]));
  const { drag, cardProps } = useCardDrag<EnquiryStatus>((id, to) => {
    const e = byId.get(id);
    if (e && e.status !== to) onMove(e, to);
  });
  const dragging = drag ? byId.get(drag.id) : undefined;

  return (
    <>
      <div className="scrollbar-thin -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-3 lg:overflow-visible lg:px-0">
        {ENQUIRY_STATUSES.map((status, col) => {
          const list = enquiries.filter((e) => e.status === status);
          list.sort(status === "closed" ? (a, b) => b.createdAt.localeCompare(a.createdAt) : urgentFirst);
          const isOver = drag?.over === status && dragging?.status !== status;
          return (
            <section
              key={status}
              data-drop={status}
              aria-label={`${STATUS_LABEL[status]} enquiries`}
              className={cn(
                "flex w-[82vw] max-w-[360px] shrink-0 snap-start flex-col rounded-2xl border border-border bg-zinc-50/70 transition-colors lg:w-auto lg:max-w-none",
                isOver && "border-brand bg-primary-soft/60 ring-2 ring-brand/30",
              )}
            >
              <header className="flex items-center gap-2 px-4 pb-2 pt-3.5">
                <span className={cn("size-2 rounded-full", TONE[status])} />
                <h3 className="text-[13px] font-semibold">{STATUS_LABEL[status]}</h3>
                <span className="text-[12px] text-muted-foreground tabular">{list.length}</span>
                <span className="ml-auto hidden truncate text-[11px] text-muted-foreground xl:block">{HINT[status]}</span>
              </header>
              <ol className="flex min-h-32 flex-1 flex-col gap-2 px-2.5 pb-2.5">
                {list.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      {...cardProps(e.id)}
                      onClick={() => onOpen(e.id)}
                      onKeyDown={(ev) => {
                        const to = ev.key === "ArrowRight" ? ENQUIRY_STATUSES[col + 1] : ev.key === "ArrowLeft" ? ENQUIRY_STATUSES[col - 1] : undefined;
                        if (!to) return;
                        ev.preventDefault();
                        onMove(e, to);
                      }}
                      aria-label={`${fullName(e)}, ${STATUS_LABEL[e.status]}. Press arrow keys to move.`}
                      className={cn(
                        "w-full cursor-grab select-none rounded-xl border border-border bg-card p-3 text-left shadow-xs transition-[opacity,box-shadow] hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand active:cursor-grabbing",
                        drag?.id === e.id && "opacity-35",
                      )}
                    >
                      <CardBody e={e} now={now} />
                    </button>
                  </li>
                ))}
                {!list.length && (
                  <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-zinc-200 p-4 text-center text-[12px] text-muted-foreground">
                    {drag ? "Drop here" : "Nothing here"}
                  </li>
                )}
              </ol>
            </section>
          );
        })}
      </div>

      {drag && dragging && (
        <div
          aria-hidden
          className="pointer-events-none fixed left-0 top-0 z-[60] rotate-2 rounded-xl border border-brand/40 bg-card p-3 shadow-xl"
          style={{ width: drag.width, transform: `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px) rotate(2deg)` }}
        >
          <CardBody e={dragging} now={now} />
        </div>
      )}
    </>
  );
}

function CardBody({ e, now }: { e: EnquiryRecord; now: number }) {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <Avatar name={fullName(e)} size="md" />
        <div className="min-w-0 flex-1">
          <div className={cn("truncate text-[13px]", e.status === "new" ? "font-semibold" : "font-medium")}>{fullName(e)}</div>
          <div className="truncate text-[12px] text-muted-foreground">{e.company ?? e.email}</div>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground">{relativeTime(e.createdAt)}</span>
      </div>
      {e.message && <p className="mt-2 line-clamp-2 text-[12px] leading-snug text-zinc-600">{e.message}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <DeadlineChip enquiry={e} now={now} />
        {e.interests.slice(0, 1).map((i) => (
          <Badge key={i} variant="outline">
            {interestShort(i)}
          </Badge>
        ))}
        {e.interests.length > 1 && <span className="text-[11px] text-muted-foreground">+{e.interests.length - 1}</span>}
      </div>
    </>
  );
}
