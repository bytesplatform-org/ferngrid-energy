"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CircleHelp, FileText, Inbox, Kanban, LayoutPanelTop, Search } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { fullName, INTEREST_SHORT } from "@/lib/admin/enquiries";
import { SECTIONS } from "@/lib/admin/sections";
import { CONTENT_PAGES } from "@/lib/admin/site-content";
import { useAdmin } from "@/lib/admin/store";
import { cn, getIn, relativeTime } from "@/lib/admin/utils";
import { areaLocked } from "@/lib/admin/plans";
import { STAGES } from "@/lib/admin/sales";
import { usePlan } from "./plan";

type Group = "Pages" | "Website copy" | "FAQ" | "Accounts" | "Deals" | "Enquiries";

interface Result {
  id: string;
  group: Group;
  title: string;
  subtitle: string;
  href: string;
}

const GROUP_ICON = { Pages: LayoutPanelTop, "Website copy": FileText, FAQ: CircleHelp, Accounts: Building2, Deals: Kanban, Enquiries: Inbox } as const;
const GROUPS: Group[] = ["Pages", "Accounts", "Deals", "Website copy", "FAQ", "Enquiries"];

/** Every string under a value, for full-text search. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => strings(v, out));
  return out;
}

function snippet(text: string, term: string) {
  const i = text.toLowerCase().indexOf(term);
  if (i < 0) return text.slice(0, 90);
  const start = Math.max(0, i - 30);
  return `${start > 0 ? "…" : ""}${text.slice(start, i + term.length + 60)}${i + term.length + 60 < text.length ? "…" : ""}`;
}

export function GlobalSearch() {
  const data = useAdmin();
  const plan = usePlan();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    const has = (s?: string) => !!s && s.toLowerCase().includes(term);
    const out: Result[] = [];

    CONTENT_PAGES.filter((p) => has(p.label)).forEach((p) =>
      out.push({ id: p.id, group: "Pages", title: p.label, subtitle: p.id === "settings" ? "Business details, navigation, footer" : `Edit ${p.live}`, href: p.href }),
    );

    for (const page of CONTENT_PAGES) {
      if (page.id === "faq") continue;
      for (const section of SECTIONS[page.id]) {
        const hit = has(section.label) ? section.where : section.paths.flatMap((p) => strings(getIn(data.content, p))).find(has);
        if (hit) {
          out.push({
            id: `${page.id}-${section.id}`,
            group: "Website copy",
            title: `${page.label} · ${section.label}`,
            subtitle: has(section.label) ? section.where : snippet(hit, term),
            href: `${page.href}?tab=${section.id}`,
          });
        }
      }
    }

    data.content.faq.categories.forEach((cat) =>
      cat.items
        .filter((item) => has(item.q) || strings(item.a).some(has))
        .forEach((item) =>
          out.push({ id: item.id, group: "FAQ", title: item.q, subtitle: cat.label, href: `/admin/faq?question=${item.id}` }),
        ),
    );

    if (!areaLocked(plan, "sales")) {
      const s = data.sales;
      s.accounts
        .filter((a) => has(a.name) || s.contacts.some((c) => c.accountId === a.id && (has(c.name) || has(c.email))))
        .slice(0, 6)
        .forEach((a) =>
          out.push({ id: a.id, group: "Accounts", title: a.name, subtitle: `${a.region} · ${s.contacts.filter((c) => c.accountId === a.id).map((c) => c.name).join(", ")}`, href: `/admin/accounts?account=${a.id}` }),
        );
      s.deals
        .filter((d) => has(d.title) || has(s.accounts.find((a) => a.id === d.accountId)?.name))
        .slice(0, 6)
        .forEach((d) =>
          out.push({ id: d.id, group: "Deals", title: `${s.accounts.find((a) => a.id === d.accountId)?.name} · ${d.title}`, subtitle: STAGES.find((x) => x.id === d.stage)?.label ?? "", href: `/admin/pipeline?deal=${d.id}` }),
        );
    }

    if (!areaLocked(plan, "enquiries")) data.enquiries
      .filter((e) => has(fullName(e)) || has(e.business) || has(e.email))
      .slice(0, 8)
      .forEach((e) =>
        out.push({
          id: e.id,
          group: "Enquiries",
          title: `${fullName(e)} · ${e.business}`,
          subtitle: `${e.interests.map((i) => INTEREST_SHORT[i]).join(", ")} · ${relativeTime(e.receivedAt)}`,
          href: `/admin/enquiries?enquiry=${e.id}`,
        }),
      );

    return out.slice(0, 30);
  }, [q, data, plan]);

  const go = (r: Result) => {
    setOpen(false);
    setQ("");
    router.push(r.href);
  };

  const groups = GROUPS.map((g) => ({ g, items: results.filter((r) => r.group === g) })).filter((x) => x.items.length);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setQ("");
      }}
    >
      <DialogPrimitive.Trigger asChild>
        <button
          aria-label="Search"
          className="flex h-10 w-10 items-center justify-center gap-2.5 rounded-xl border border-border bg-zinc-50 text-sm text-muted-foreground transition-colors hover:bg-zinc-100 md:w-full md:justify-start md:px-4"
        >
          <Search className="size-[18px]" />
          <span className="hidden flex-1 truncate text-left md:block">{areaLocked(plan, "sales") ? "Search pages and copy…" : "Search accounts, deals, pages…"}</span>
          <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 font-sans text-[10px] font-medium md:inline">⌘K</kbd>
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-zinc-950/40 data-[state=open]:animate-in" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-xl border border-border bg-card shadow-2xl data-[state=open]:animate-in">
          <DialogPrimitive.Title className="sr-only">Search the admin</DialogPrimitive.Title>
          <div className="flex items-center gap-2 border-b border-border px-4">
            <Search className="size-4 text-muted-foreground" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, results.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                }
                if (e.key === "Enter" && results[active]) go(results[active]);
              }}
              placeholder="Search website copy, FAQ questions and enquiries…"
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">ESC</kbd>
          </div>
          <div className="scrollbar-thin max-h-[60vh] overflow-y-auto p-2">
            {!q.trim() && (
              <div className="px-3 py-6 text-center text-sm text-muted-foreground">
                Try{" "}
                {["April 2027", "packages", "training"].map((t, i) => (
                  <span key={t}>
                    {i > 0 && (i === 2 ? ", or " : ", ")}
                    <button className="font-medium text-brand-strong hover:underline" onClick={() => setQ(t)}>
                      {t}
                    </button>
                  </span>
                ))}
              </div>
            )}
            {q.trim() && results.length === 0 && <div className="px-3 py-8 text-center text-sm text-muted-foreground">No results for “{q}”.</div>}
            {groups.map(({ g, items }) => {
              const Icon = GROUP_ICON[g];
              return (
                <div key={g} className="mb-1">
                  <div className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</div>
                  {items.map((r) => {
                    const idx = results.indexOf(r);
                    return (
                      <button
                        key={r.group + r.id}
                        onMouseEnter={() => setActive(idx)}
                        onClick={() => go(r)}
                        className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2 text-left", idx === active ? "bg-muted" : "hover:bg-muted/60")}
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground">
                          <Icon className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{r.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
