"use client";
import { useMemo, useState } from "react";
import { GripVertical, Kanban, List, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { OPEN_STAGES, PACKAGES, STAGES, sum, weighted, type PackageId, type StageId } from "@/lib/admin/sales";
import { moveDeal } from "@/lib/admin/sales-actions";
import { cn, daysUntil, formatDate, formatMoney, relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Select } from "@/components/admin/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Avatar } from "@/components/admin/shared/avatar";
import { PageHeader } from "@/components/admin/shared/page-header";
import { NewDealDialog } from "./dialogs";
import { DeadlineChip, PackageBadge, StageBadge, StageDot, usePanels, useSales } from "./shared";

const BOARD = STAGES.filter((s) => s.id !== "lost");

export function PipelineView() {
  const sales = useSales();
  const { openDeal, openAccount } = usePanels();
  const [view, setView] = useState<"board" | "list">("board");
  const [pkg, setPkg] = useState<"all" | PackageId>("all");
  const [q, setQ] = useState("");
  const [showLost, setShowLost] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<StageId | null>(null);
  const [newDeal, setNewDeal] = useState(false);

  const accountName = (id: string) => sales.accounts.find((a) => a.id === id)?.name ?? "";
  const deals = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sales.deals.filter((d) => (pkg === "all" || d.package === pkg) && (!t || accountName(d.accountId).toLowerCase().includes(t) || d.title.toLowerCase().includes(t)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sales.deals, sales.accounts, pkg, q]);
  const open = deals.filter((d) => OPEN_STAGES.includes(d.stage));

  const drop = (stage: StageId) => {
    const deal = sales.deals.find((d) => d.id === dragId);
    if (deal && deal.stage !== stage) {
      moveDeal(deal.id, stage);
      toast.success(`${accountName(deal.accountId)} → ${STAGES.find((s) => s.id === stage)?.label}`);
    }
    setDragId(null);
    setOver(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pipeline"
        description={`${open.length} open deals · ${formatMoney(sum(open))} in pipeline · ${formatMoney(weighted(open))} weighted`}
        meta={<DeadlineChip />}
        actions={
          <Button onClick={() => setNewDeal(true)}>
            <Plus /> New deal
          </Button>
        }
        className="mb-0"
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div role="group" aria-label="View" className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-border bg-card p-1">
          {(
            [
              ["board", "Board", Kanban],
              ["list", "List", List],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium", view === v ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <Select value={pkg} onValueChange={(v) => setPkg(v as typeof pkg)} className="h-10 w-48 rounded-xl" aria-label="Package">
          <option value="all">All packages</option>
          {Object.entries(PACKAGES).map(([k, p]) => (
            <option key={k} value={k}>
              {p.label}
            </option>
          ))}
        </Select>
        <label className="inline-flex items-center gap-2 text-[13px] text-muted-foreground">
          <input type="checkbox" checked={showLost} onChange={(e) => setShowLost(e.target.checked)} className="size-4 accent-[#4a6438]" />
          Show lost deals
        </label>
        <div className="relative lg:ml-auto lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search deals or accounts" className="h-10 rounded-xl pl-9" aria-label="Search deals" />
        </div>
      </div>

      {view === "board" ? (
        <div className="scrollbar-thin flex gap-3 overflow-x-auto pb-3">
          {[...BOARD, ...(showLost ? STAGES.filter((s) => s.id === "lost") : [])].map((stage) => {
            const items = deals.filter((d) => d.stage === stage.id);
            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(stage.id);
                }}
                onDragLeave={() => setOver((o) => (o === stage.id ? null : o))}
                onDrop={() => drop(stage.id)}
                className={cn("flex w-[264px] shrink-0 flex-col rounded-2xl border border-border bg-zinc-50/80 transition-colors", over === stage.id && "border-brand bg-primary-soft/70")}
              >
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <StageDot stage={stage.id} />
                    <span className="text-[13px] font-semibold">{stage.label}</span>
                    <span className="rounded bg-card px-1.5 text-[11px] font-medium text-muted-foreground tabular">{items.length}</span>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground tabular">{formatMoney(sum(items))}</span>
                </div>
                <div className="flex min-h-28 flex-1 flex-col gap-2 px-2 pb-2">
                  {items.map((d) => {
                    const contact = sales.contacts.find((c) => c.id === d.contactId);
                    const inStage = -daysUntil(d.stageChangedAt);
                    return (
                      <div
                        key={d.id}
                        draggable
                        onDragStart={() => setDragId(d.id)}
                        onDragEnd={() => setDragId(null)}
                        className={cn("group rounded-xl border border-border bg-card p-3 shadow-[0_1px_0_rgb(0_0_0/0.02)] transition-colors hover:border-zinc-300", dragId === d.id && "opacity-50")}
                      >
                        <div className="flex items-start gap-1.5">
                          <GripVertical className="mt-0.5 size-3.5 shrink-0 cursor-grab text-zinc-300 group-hover:text-zinc-400" />
                          <button className="min-w-0 flex-1 text-left" onClick={() => openDeal(d.id)}>
                            <div className="truncate text-[13px] font-semibold hover:text-brand-strong">{accountName(d.accountId)}</div>
                            <div className="truncate text-[12px] text-muted-foreground">{d.title}</div>
                          </button>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="text-[14px] font-semibold tabular">{formatMoney(d.value)}</span>
                          <PackageBadge pkg={d.package} />
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            {contact && <Avatar name={contact.name} size="xs" />}
                            <span className="truncate">{contact?.name}</span>
                          </span>
                          <span className={cn("shrink-0 tabular", inStage > 14 && OPEN_STAGES.includes(d.stage) && "font-medium text-amber-600")}>{inStage}d in stage</span>
                        </div>
                      </div>
                    );
                  })}
                  {!items.length && <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border py-6 text-[11px] text-muted-foreground">Drop deals here</div>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Package</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Expected close</TableHead>
                <TableHead className="text-right">Last change</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deals
                .filter((d) => showLost || d.stage !== "lost")
                .sort((a, b) => STAGES.findIndex((s) => s.id === b.stage) - STAGES.findIndex((s) => s.id === a.stage))
                .map((d) => (
                  <TableRow key={d.id} className="cursor-pointer" onClick={() => openDeal(d.id)}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={accountName(d.accountId)} size="md" />
                        <div className="min-w-0">
                          <button className="block truncate text-[13px] font-medium hover:underline" onClick={(e) => { e.stopPropagation(); openAccount(d.accountId); }}>
                            {accountName(d.accountId)}
                          </button>
                          <div className="truncate text-[12px] text-muted-foreground">{d.title}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StageBadge stage={d.stage} />
                    </TableCell>
                    <TableCell>
                      <PackageBadge pkg={d.package} />
                    </TableCell>
                    <TableCell className="text-right text-[13px] font-medium tabular">{formatMoney(d.value)}</TableCell>
                    <TableCell className="text-[13px] text-zinc-600">{formatDate(d.expectedClose, { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                    <TableCell className="text-right text-[13px] text-zinc-600">{relativeTime(d.stageChangedAt)}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <NewDealDialog open={newDeal} onOpenChange={setNewDeal} onCreated={openDeal} />
    </div>
  );
}
