"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, FileText, Plus, Search } from "lucide-react";
import type { ArticleListItem } from "@/lib/admin/article-data";
import { cn, formatDate, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { EmptyState } from "@/components/admin/shared/empty-state";
import { PageHeader } from "@/components/admin/shared/page-header";

type Filter = "all" | "published" | "draft";

export function ArticlesView({ articles }: { articles: ArticleListItem[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const counts = {
    all: articles.length,
    published: articles.filter((a) => a.status === "published").length,
    draft: articles.filter((a) => a.status === "draft").length,
  };
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return articles.filter(
      (a) => (filter === "all" || a.status === filter) && (!term || [a.title, a.slug, a.targetKeyword ?? ""].some((s) => s.toLowerCase().includes(term))),
    );
  }, [articles, q, filter]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Articles"
        description={`${counts.published} published · ${counts.draft} ${counts.draft === 1 ? "draft" : "drafts"} · each article lives at ferngrid-energy.com/{slug}`}
        actions={
          <Button asChild>
            <Link href="/admin/articles/new">
              <Plus /> New article
            </Link>
          </Button>
        }
        className="mb-0"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div role="group" aria-label="Status" className="inline-flex w-fit items-center gap-0.5 rounded-xl border border-border bg-card p-1">
          {(["all", "published", "draft"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={filter === s}
              onClick={() => setFilter(s)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] font-medium capitalize transition-colors", filter === s ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground")}
            >
              {s === "all" ? "All" : s === "draft" ? "Drafts" : "Published"}
              <span className={cn("text-[11px] tabular", filter === s ? "text-zinc-300" : "text-zinc-400")}>{counts[s]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, slug, keyword…" className="h-10 rounded-xl pl-9" aria-label="Search articles" />
        </div>
      </div>

      <Card className="overflow-hidden">
        {articles.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No articles yet"
            description="Write the first article for the BAL-007-1 content hub. It stays a draft until you publish it."
            className="m-5"
            action={
              <Button asChild size="sm">
                <Link href="/admin/articles/new">
                  <Plus /> New article
                </Link>
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState icon={FileText} title="No articles match" description="Try another filter or search." className="m-5" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Article</TableHead>
                <TableHead>Keyword</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Updated</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id} className="cursor-pointer" onClick={() => router.push(`/admin/articles/${a.id}`)}>
                  <TableCell>
                    <Link href={`/admin/articles/${a.id}`} className="block max-w-[420px] truncate text-[13px] font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {a.title}
                    </Link>
                    <div className="truncate text-[12px] text-muted-foreground">/{a.slug}</div>
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate text-[13px]">{a.targetKeyword ?? <span className="text-muted-foreground">Not set</span>}</TableCell>
                  <TableCell>
                    {a.status === "published" ? (
                      <Badge variant="success" title={a.publishedAt ? `Published ${formatDate(a.publishedAt)}` : undefined}>
                        Published
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Draft</Badge>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-right text-[13px] text-zinc-600 tabular">{relativeTime(a.updatedAt)}</TableCell>
                  <TableCell>
                    {a.status === "published" && (
                      <a href={`/${a.slug}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-muted-foreground hover:text-foreground" aria-label="View live">
                        <ExternalLink className="size-4" />
                      </a>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
