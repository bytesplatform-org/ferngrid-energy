"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Download, Inbox, Search, X } from "lucide-react";
import { toast } from "sonner";
import { ENQUIRY_STATUSES, INTEREST_OPTIONS, STATUS_LABEL, fullName, interestShort, type EnquiryRecord, type EnquiryStatus } from "@/lib/enquiries/types";
import { cn, formatDateTime, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/admin/ui/dropdown-menu";
import { Input } from "@/components/admin/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { Avatar } from "@/components/admin/shared/avatar";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { PageHeader } from "@/components/admin/shared/page-header";
import { EnquirySheet } from "./enquiry-sheet";
import { StatusBadge } from "./status";

type StatusFilter = "all" | EnquiryStatus;

function toCsv(rows: EnquiryRecord[]) {
  // Leading = + - @ would make a spreadsheet run the cell as a formula.
  const esc = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const head = ["Received", "Status", "First name", "Last name", "Email", "Phone", "Company", "Interested in", "Message", "Internal notes", "Sent from", "Emailed"];
  const body = rows.map((e) =>
    [
      formatDateTime(e.createdAt),
      STATUS_LABEL[e.status],
      e.firstName,
      e.lastName,
      e.email,
      e.phone ?? "",
      e.company ?? "",
      e.interests.join("; "),
      e.message ?? "",
      e.notes ?? "",
      e.sourcePage ?? "",
      e.emailSent ? "Yes" : "No",
    ]
      .map((v) => esc(String(v)))
      .join(","),
  );
  return [head.map(esc).join(","), ...body].join("\r\n");
}

export function EnquiriesView({ enquiries }: { enquiries: EnquiryRecord[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");
  const statusParam = params.get("status");
  const status: StatusFilter = ENQUIRY_STATUSES.includes(statusParam as EnquiryStatus) ? (statusParam as EnquiryStatus) : "all";

  const openId = params.get("enquiry");
  const interestParam = params.get("interest");
  const interest = interestParam !== null && INTEREST_OPTIONS[Number(interestParam)] ? INTEREST_OPTIONS[Number(interestParam)] : null;

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null) next.delete(key);
    else next.set(key, value);
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  const counts = useMemo(
    () => ({
      all: enquiries.length,
      new: enquiries.filter((e) => e.status === "new").length,
      contacted: enquiries.filter((e) => e.status === "contacted").length,
      closed: enquiries.filter((e) => e.status === "closed").length,
    }),
    [enquiries],
  );

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return enquiries.filter(
      (e) =>
        (status === "all" || e.status === status) &&
        (interest === null || e.interests.includes(interest)) &&
        (!term || [fullName(e), e.email, e.company ?? "", e.message ?? "", e.notes ?? ""].some((s) => s.toLowerCase().includes(term))),
    );
  }, [enquiries, q, status, interest]);

  const open = enquiries.find((e) => e.id === openId) ?? null;

  function exportCsv() {
    // BOM so Excel reads the file as UTF-8.
    const blob = new Blob(["﻿", toCsv(rows)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ferngrid-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success(`Exported ${rows.length} ${rows.length === 1 ? "enquiry" : "enquiries"}`);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Enquiries"
        description={`${enquiries.length} ${enquiries.length === 1 ? "enquiry" : "enquiries"} from the website contact form · ${counts.new} new`}
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
            <Download /> Export CSV
          </Button>
        }
        className="mb-0"
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div role="group" aria-label="Status" className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-border bg-card p-1">
          {(["all", ...ENQUIRY_STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => setParam("status", s === "all" ? null : s)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium transition-colors",
                status === s ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {s === "all" ? "All" : STATUS_LABEL[s]}
              <span className={cn("text-[11px] tabular", status === s ? "text-zinc-300" : "text-zinc-400")}>{counts[s]}</span>
            </button>
          ))}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 w-fit rounded-xl">
              {interest === null ? "All interests" : interestShort(interest)}
              <ChevronDown className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-80">
            <DropdownMenuLabel>Interested in</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => setParam("interest", null)}>All interests</DropdownMenuItem>
            <DropdownMenuSeparator />
            {INTEREST_OPTIONS.map((label, i) => (
              <DropdownMenuItem key={label} onSelect={() => setParam("interest", String(i))} className="items-start">
                <span className={cn("leading-snug", interest === label && "font-medium")}>{label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="relative lg:ml-auto lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, email, notes…" className="h-10 rounded-xl pl-9" aria-label="Search enquiries" />
          {q && (
            <button className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground" onClick={() => setQ("")} aria-label="Clear search">
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <Card className="overflow-hidden">
        {enquiries.length === 0 ? (
          <EmptyState icon={Inbox} title="No enquiries yet" description="Messages sent through the contact form on /contact appear here." className="m-5" />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No enquiries match"
            description="Try another status, interest or search."
            className="m-5"
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQ("");
                  router.replace(pathname, { scroll: false });
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Interested in</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow
                  key={e.id}
                  className={cn("cursor-pointer", e.status === "new" && "bg-primary-soft/50 hover:bg-primary-soft")}
                  onClick={() => setParam("enquiry", e.id)}
                >
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={fullName(e)} size="md" />
                      <div className="min-w-0 max-w-[260px]">
                        <div className={cn("flex items-center gap-1.5 truncate text-[13px]", e.status === "new" ? "font-semibold" : "font-medium")}>
                          {fullName(e)}
                          {e.status === "new" && <span className="size-1.5 shrink-0 rounded-full bg-brand" />}
                        </div>
                        <div className="truncate text-[12px] text-muted-foreground">{e.email}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[220px] truncate text-[13px]">{e.company ?? <span className="text-muted-foreground">Not given</span>}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      {e.interests.slice(0, 2).map((i) => (
                        <Badge key={i} variant="outline">
                          {interestShort(i)}
                        </Badge>
                      ))}
                      {e.interests.length > 2 && <span className="text-[12px] text-muted-foreground">+{e.interests.length - 2}</span>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={e.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right text-[13px] text-zinc-600 tabular" title={formatDateTime(e.createdAt)}>
                    {relativeTime(e.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <EnquirySheet key={open?.id ?? "none"} enquiry={open} onClose={() => setParam("enquiry", null)} />
    </div>
  );
}
