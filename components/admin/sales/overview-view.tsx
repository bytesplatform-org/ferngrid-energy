"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, CalendarClock, Hourglass, Kanban, Target, Trophy } from "lucide-react";
import { DEADLINE, OPEN_STAGES, PACKAGES, READINESS, STAGES, STAGE_PROBABILITY, WON_STAGES, daysToDeadline, sum, weighted, type Readiness } from "@/lib/admin/sales";
import { cn, daysUntil, formatMoney, relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Gauge, MiniBars } from "@/components/admin/shared/mini-charts";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard } from "@/components/admin/shared/stat-card";
import { TaskRow } from "./panels";
import { ActivityTimeline, PackageBadge, StageDot, usePanels, useSales } from "./shared";

const READINESS_TONE: Record<Readiness, string> = {
  "not-started": "bg-red-400",
  planning: "bg-amber-400",
  "own-tool": "bg-sky-400",
  outsourced: "bg-zinc-400",
  "on-fest": "bg-brand",
};

function MoneyTip({ active, payload }: { active?: boolean; payload?: { payload: { month: string; weighted: number; total: number } }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-dark px-3.5 py-2.5 text-white shadow-lg">
      <div className="text-[12px] text-zinc-400">Expected to close in {p.month}</div>
      <div className="mt-1 text-[15px] font-semibold tabular">{formatMoney(p.weighted)} weighted</div>
      <div className="text-[12px] text-zinc-400 tabular">{formatMoney(p.total)} if every deal closes</div>
    </div>
  );
}

export function SalesOverview() {
  const sales = useSales();
  const { openDeal } = usePanels();
  const open = sales.deals.filter((d) => OPEN_STAGES.includes(d.stage));
  const won = sales.deals.filter((d) => WON_STAGES.includes(d.stage));
  const lost = sales.deals.filter((d) => d.stage === "lost");
  const winRate = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0;
  const days = daysToDeadline();
  const deadlineDate = new Date(DEADLINE).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  // Weighted pipeline by expected-close month, from this month to the deadline month.
  const forecast = useMemo(() => {
    const months: { key: string; month: string; weighted: number; total: number }[] = [];
    const d = new Date();
    d.setDate(1);
    const end = new Date(DEADLINE);
    while (d <= end || months.length < 5) {
      months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }), weighted: 0, total: 0 });
      d.setMonth(d.getMonth() + 1);
      if (months.length > 8) break;
    }
    for (const deal of open) {
      const c = new Date(deal.expectedClose);
      const m = months.find((x) => x.key === `${c.getFullYear()}-${c.getMonth()}`) ?? (c < new Date() ? months[0] : months[months.length - 1]);
      m.weighted += deal.value * STAGE_PROBABILITY[deal.stage];
      m.total += deal.value;
    }
    return months.map((m) => ({ ...m, weighted: Math.round(m.weighted) }));
  }, [open]);

  const byStage = STAGES.filter((s) => OPEN_STAGES.includes(s.id)).map((s) => {
    const items = open.filter((d) => d.stage === s.id);
    return { ...s, count: items.length, value: sum(items) };
  });
  const maxStage = Math.max(1, ...byStage.map((s) => s.value));
  const readiness = (Object.keys(READINESS) as Readiness[]).map((r) => ({ r, n: sales.accounts.filter((a) => a.readiness === r).length }));
  const tasksDue = sales.tasks.filter((t) => !t.done && daysUntil(t.due) <= 1).sort((a, b) => a.due.localeCompare(b.due));
  const recentWins = [...won].sort((a, b) => b.stageChangedAt.localeCompare(a.stageChangedAt));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Sales Overview"
        description={`${open.length} open deals across ${new Set(open.map((d) => d.accountId)).size} Balancing Authorities`}
        actions={
          <Button asChild>
            <Link href="/admin/pipeline">
              <Kanban /> Open pipeline
            </Link>
          </Button>
        }
        className="mb-0"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          highlight
          label="Open pipeline"
          value={formatMoney(sum(open))}
          trend={{ value: formatMoney(weighted(open)), label: "weighted", direction: "neutral" }}
          chart={<MiniBars values={byStage.map((s) => s.value)} />}
        />
        <StatCard label="Won" value={formatMoney(sum(won))} icon={Trophy} trend={{ value: `${won.length}`, label: `customers · ${recentWins[0] ? `last ${relativeTime(recentWins[0].stageChangedAt)}` : ""}`, direction: "neutral" }} />
        <StatCard
          label="Win rate"
          value={`${winRate}%`}
          icon={Target}
          trend={{ value: `${won.length} won`, label: `· ${lost.length} lost`, direction: "neutral" }}
          chart={
            <div className="text-center">
              <Gauge value={winRate} />
              <div className="text-[10px] text-muted-foreground">of decided deals</div>
            </div>
          }
        />
        <StatCard label="Days to BAL-007-1" value={Math.max(0, days)} icon={Hourglass} iconTone="rose" hint={`Required from ${deadlineDate}`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,6fr)_minmax(0,4fr)]">
        <Card className="flex min-w-0 flex-col">
          <CardHeader>
            <div>
              <CardTitle>Forecast to the deadline</CardTitle>
              <CardDescription>Weighted value of open deals by expected close month</CardDescription>
            </div>
          </CardHeader>
          <div className="h-[260px] px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecast} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#eef0ea" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6b7064" }} tickMargin={10} />
                <YAxis tickFormatter={(v: number) => formatMoney(v)} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6b7064" }} width={52} />
                <Tooltip content={<MoneyTip />} cursor={{ fill: "rgb(135 169 107 / 0.12)" }} />
                <Bar dataKey="weighted" fill="#87a96b" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="items-center">
            <div>
              <CardTitle>Pipeline by stage</CardTitle>
              <CardDescription>Open deals only</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/pipeline">
                View all <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5">
            {byStage.map((s) => (
              <li key={s.id}>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="flex items-center gap-2">
                    <StageDot stage={s.id} />
                    {s.label}
                  </span>
                  <span className="tabular text-muted-foreground">
                    <span className="font-semibold text-foreground">{formatMoney(s.value)}</span> · {s.count}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-zinc-100">
                  <div className={cn("h-full rounded-full", s.tone)} style={{ width: `${(s.value / maxStage) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card className="min-w-0">
          <CardHeader>
            <div>
              <CardTitle>BAL-007-1 readiness</CardTitle>
              <CardDescription>Where your {sales.accounts.length} accounts stand</CardDescription>
            </div>
          </CardHeader>
          <div className="px-5 pb-5">
            <div className="flex h-3 overflow-hidden rounded-full">
              {readiness.map(({ r, n }) => (
                <div key={r} className={READINESS_TONE[r]} style={{ width: `${(n / Math.max(1, sales.accounts.length)) * 100}%` }} title={`${READINESS[r].label}: ${n}`} />
              ))}
            </div>
            <ul className="mt-4 space-y-2">
              {readiness.map(({ r, n }) => (
                <li key={r} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2.5 rounded-sm", READINESS_TONE[r])} />
                    {READINESS[r].label}
                  </span>
                  <span className="font-medium tabular">{n}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-2.5 text-[12.5px] text-muted-foreground">
              <span className="font-medium text-foreground">{readiness.find((x) => x.r === "not-started")?.n} accounts haven&apos;t started</span> with {Math.max(0, days)} days to go.
              They&apos;re the audience for the Deadline countdown sequence.
            </p>
          </div>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="items-center">
            <div>
              <CardTitle>Due now</CardTitle>
              <CardDescription>Overdue, today and tomorrow</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/admin/tasks">
                All tasks <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <ul className="space-y-0.5 px-3 pb-4">
            {tasksDue.length ? tasksDue.map((t) => <TaskRow key={t.id} id={t.id} showAccount />) : <li className="px-2 text-[13px] text-muted-foreground">Nothing due.</li>}
          </ul>
          <div className="mx-5 mb-5 space-y-2 border-t border-border pt-4">
            <div className="text-[13px] font-semibold">Recently won</div>
            {recentWins.slice(0, 3).map((d) => (
              <button key={d.id} onClick={() => openDeal(d.id)} className="flex w-full items-center gap-2 text-left text-[13px] hover:underline">
                <Trophy className="size-3.5 text-emerald-600" />
                <span className="min-w-0 flex-1 truncate">{sales.accounts.find((a) => a.id === d.accountId)?.name}</span>
                <PackageBadge pkg={d.package} />
                <span className="font-medium tabular">{formatMoney(d.value)}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card className="min-w-0 lg:col-span-2 xl:col-span-1">
          <CardHeader>
            <div>
              <CardTitle>Latest activity</CardTitle>
              <CardDescription>Emails, calls, meetings and stage changes</CardDescription>
            </div>
          </CardHeader>
          <div className="px-5 pb-5">
            <ActivityTimeline items={sales.activities.slice(0, 7)} showAccount />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Packages in play</CardTitle>
            <CardDescription>Open and won deals by FEST package</CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-5">
          {(Object.keys(PACKAGES) as (keyof typeof PACKAGES)[]).map((k) => {
            const o = open.filter((d) => d.package === k);
            const w = won.filter((d) => d.package === k);
            return (
              <div key={k} className="rounded-xl border border-border p-4">
                <PackageBadge pkg={k} />
                <div className="mt-2 truncate text-[12px] text-muted-foreground">{PACKAGES[k].name}</div>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className="text-[20px] font-bold tabular">{o.length}</div>
                    <div className="text-[11px] text-muted-foreground">open · {formatMoney(sum(o))}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[15px] font-semibold text-emerald-600 tabular">{w.length}</div>
                    <div className="text-[11px] text-muted-foreground">won</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <CalendarClock className="size-3.5" /> Forecast weights each open deal by its chance of closing at its current stage (5% for a new lead up to 70% at proposal).
      </p>
    </div>
  );
}
