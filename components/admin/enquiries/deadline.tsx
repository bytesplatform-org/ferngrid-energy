"use client";
import { useEffect, useState } from "react";
import { AlarmClock, CalendarClock } from "lucide-react";
import { dueLabel, dueOf, urgencyOf, type Urgency } from "@/lib/enquiries/deadline";
import type { EnquiryRecord } from "@/lib/enquiries/types";
import { formatDateTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";

/** The current time, ticking every minute so "in 5h" stays true. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

const VARIANT: Record<Urgency, "danger" | "warning" | "info" | "outline"> = { overdue: "danger", today: "warning", soon: "info", later: "outline" };

/** The enquiry's next deadline (reply or follow-up), coloured by how close it is. Nothing when there is none. */
export function DeadlineChip({ enquiry, now, className }: { enquiry: EnquiryRecord; now: number; className?: string }) {
  const due = dueOf(enquiry);
  if (!due) return null;
  const Icon = due.kind === "reply" ? AlarmClock : CalendarClock;
  return (
    <Badge variant={VARIANT[urgencyOf(due.at, now)]} className={className} title={`${due.kind === "reply" ? "Reply due" : "Follow up"} ${formatDateTime(due.at)}`}>
      <Icon /> {dueLabel(due, now)}
    </Badge>
  );
}
