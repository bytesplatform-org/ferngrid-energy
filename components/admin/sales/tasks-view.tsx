"use client";
import { useState } from "react";
import { CalendarClock, CheckCheck, ListPlus } from "lucide-react";
import { daysUntil } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { PageHeader } from "@/components/admin/shared/page-header";
import { TaskDialog } from "./dialogs";
import { TaskRow } from "./panels";
import { useSales } from "./shared";

export function TasksView() {
  const sales = useSales();
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const open = sales.tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
  const groups = [
    { title: "Overdue", tone: "text-red-600", items: open.filter((t) => daysUntil(t.due) < 0) },
    { title: "Today", tone: "text-amber-600", items: open.filter((t) => daysUntil(t.due) === 0) },
    { title: "Next 7 days", tone: "", items: open.filter((t) => daysUntil(t.due) > 0 && daysUntil(t.due) <= 7) },
    { title: "Later", tone: "", items: open.filter((t) => daysUntil(t.due) > 7) },
  ];
  const done = sales.tasks.filter((t) => t.done);
  const upcoming = sales.bookings.filter((b) => b.status === "scheduled" && daysUntil(b.at) >= 0).sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Tasks"
        description={`${open.length} open · ${groups[0].items.length} overdue · ${groups[1].items.length} due today`}
        actions={
          <Button onClick={() => setAdding(true)}>
            <ListPlus /> New task
          </Button>
        }
        className="mb-0"
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {groups
            .filter((g) => g.items.length)
            .map((g) => (
              <Card key={g.title}>
                <CardHeader className="pb-2">
                  <CardTitle className={g.tone}>
                    {g.title} <span className="ml-1 text-[13px] font-normal text-muted-foreground">{g.items.length}</span>
                  </CardTitle>
                </CardHeader>
                <ul className="space-y-0.5 px-3 pb-3">
                  {g.items.map((t) => (
                    <TaskRow key={t.id} id={t.id} showAccount />
                  ))}
                </ul>
              </Card>
            ))}
          {!open.length && (
            <Card className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted-foreground">
              <CheckCheck className="size-6" /> All caught up.
            </Card>
          )}
          <button className="text-[13px] font-medium text-brand-strong hover:underline" onClick={() => setShowDone((s) => !s)}>
            {showDone ? "Hide" : "Show"} completed ({done.length})
          </button>
          {showDone && (
            <Card>
              <ul className="space-y-0.5 p-3">
                {done.map((t) => (
                  <TaskRow key={t.id} id={t.id} showAccount />
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card className="h-fit">
          <CardHeader>
            <div>
              <CardTitle>Upcoming meetings</CardTitle>
              <CardDescription>Consultations and FEST demos</CardDescription>
            </div>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5">
            {upcoming.length ? (
              upcoming.map((b) => {
                const a = sales.accounts.find((x) => x.id === b.accountId);
                const c = sales.contacts.find((x) => x.id === b.contactId);
                return (
                  <li key={b.id} className="flex gap-3">
                    <span className="flex size-9 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-soft text-brand-strong">
                      <span className="text-[9px] font-semibold uppercase leading-none">{new Date(b.at).toLocaleDateString("en-US", { month: "short" })}</span>
                      <span className="text-[14px] font-bold leading-none">{new Date(b.at).getDate()}</span>
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">
                        {b.kind} · {a?.name}
                      </div>
                      <div className="flex items-center gap-1 text-[12px] text-muted-foreground">
                        <CalendarClock className="size-3" />
                        {new Date(b.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} with {c?.name}
                      </div>
                    </div>
                  </li>
                );
              })
            ) : (
              <li className="text-[13px] text-muted-foreground">Nothing booked.</li>
            )}
          </ul>
        </Card>
      </div>
      <TaskDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
