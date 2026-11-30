"use client";
import { useMemo, useState } from "react";
import { Building2, Plus, Search, Send } from "lucide-react";
import { OPEN_STAGES, READINESS, REGIONS, festFit, sum, type Readiness } from "@/lib/admin/sales";
import { cn, formatMoney, relativeTime } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Select } from "@/components/admin/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Avatar } from "@/components/admin/shared/avatar";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { PageHeader } from "@/components/admin/shared/page-header";
import { StatCard } from "@/components/admin/shared/stat-card";
import { EnrollDialog, NewAccountDialog } from "./dialogs";
import { FitBadge, ReadinessBadge, usePanels, useSales } from "./shared";

export function AccountsView() {
  const sales = useSales();
  const { openAccount } = usePanels();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("all");
  const [readiness, setReadiness] = useState<"all" | Readiness>("all");
  const [fit, setFit] = useState("all");
  const [adding, setAdding] = useState(false);
  const [enrolling, setEnrolling] = useState(false);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return sales.accounts
      .map((a) => {
        const deals = sales.deals.filter((d) => d.accountId === a.id);
        const open = deals.filter((d) => OPEN_STAGES.includes(d.stage));
        const last = sales.activities.find((x) => x.accountId === a.id);
        const people = sales.contacts.filter((c) => c.accountId === a.id);
        return { a, open, deals, last, people };
      })
      .filter(
        ({ a }) =>
          (region === "all" || a.region === region) &&
          (readiness === "all" || a.readiness === readiness) &&
          (fit === "all" || festFit(a) === fit) &&
          (!t || a.name.toLowerCase().includes(t) || a.fuels.join(" ").toLowerCase().includes(t)),
      )
      .sort((x, y) => (y.last?.at ?? "").localeCompare(x.last?.at ?? ""));
  }, [sales, q, region, readiness, fit]);

  const engaged = sales.accounts.filter((a) => sales.activities.some((x) => x.accountId === a.id && ["email", "call", "meeting", "questionnaire"].includes(x.type))).length;
  const inPipeline = new Set(sales.deals.filter((d) => OPEN_STAGES.includes(d.stage)).map((d) => d.accountId)).size;
  const customers = sales.accounts.filter((a) => a.readiness === "on-fest").length;
  const strong = sales.accounts.filter((a) => festFit(a) === "Strong").length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Accounts"
        description={`${sales.accounts.length} Balancing Authorities · ${sales.contacts.length} people`}
        actions={
          <>
            <Button variant="outline" onClick={() => setEnrolling(true)}>
              <Send /> Add to a sequence
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add account
            </Button>
          </>
        }
        className="mb-0"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard highlight label="Contacted" value={`${engaged}/${sales.accounts.length}`} hint="Balancing Authorities reached so far" />
        <StatCard label="In the pipeline" value={inPipeline} icon={Building2} hint="Accounts with an open deal" />
        <StatCard label="Customers" value={customers} icon={Building2} hint="Running Near-Term ERAs on FEST" />
        <StatCard label="Strong FEST fit" value={strong} icon={Building2} hint="Oil-backed or dual-fuel fleets" />
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Select value={region} onValueChange={setRegion} className="h-10 w-44 rounded-xl" aria-label="Region">
          <option value="all">All regions</option>
          {REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </Select>
        <Select value={readiness} onValueChange={(v) => setReadiness(v as typeof readiness)} className="h-10 w-52 rounded-xl" aria-label="Readiness">
          <option value="all">Any readiness</option>
          {Object.entries(READINESS).map(([k, r]) => (
            <option key={k} value={k}>
              {r.label}
            </option>
          ))}
        </Select>
        <Select value={fit} onValueChange={setFit} className="h-10 w-40 rounded-xl" aria-label="FEST fit">
          <option value="all">Any fit</option>
          <option value="Strong">Strong fit</option>
          <option value="Good">Good fit</option>
          <option value="Moderate">Moderate fit</option>
        </Select>
        <div className="relative lg:ml-auto lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or fuel" className="h-10 rounded-xl pl-9" aria-label="Search accounts" />
        </div>
      </div>

      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={Building2} title="No accounts match" className="m-5" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Balancing Authority</TableHead>
                <TableHead>Readiness</TableHead>
                <TableHead>Generation mix</TableHead>
                <TableHead className="text-right">Open pipeline</TableHead>
                <TableHead className="text-right">People</TableHead>
                <TableHead className="text-right">Last activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ a, open, last, people }) => (
                <TableRow key={a.id} className="cursor-pointer" onClick={() => openAccount(a.id)}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={a.name} size="md" />
                      <div className="min-w-0 max-w-[260px]">
                        <div className="truncate text-[13px] font-medium">{a.name}</div>
                        <div className="truncate text-[12px] text-muted-foreground">
                          {a.region}
                          {a.peakMw ? ` · ${a.peakMw.toLocaleString()} MW` : ""}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <ReadinessBadge readiness={a.readiness} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <FitBadge account={a} />
                      <span className="truncate text-[12px] text-muted-foreground">{a.fuels.slice(0, 3).join(", ")}</span>
                    </div>
                  </TableCell>
                  <TableCell className={cn("text-right text-[13px] tabular", open.length ? "font-medium" : "text-zinc-400")}>{open.length ? formatMoney(sum(open)) : "—"}</TableCell>
                  <TableCell className="text-right text-[13px] text-zinc-600 tabular">{people.length}</TableCell>
                  <TableCell className="text-right text-[13px] text-zinc-600">{last ? relativeTime(last.at) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <NewAccountDialog open={adding} onOpenChange={setAdding} onCreated={openAccount} />
      <EnrollDialog open={enrolling} onOpenChange={setEnrolling} />
    </div>
  );
}
