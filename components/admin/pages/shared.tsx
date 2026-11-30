"use client";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { SECTIONS } from "@/lib/admin/sections";
import type { ContentPageId } from "@/lib/admin/site-content";

export function where(page: ContentPageId, id: string) {
  return SECTIONS[page].find((s) => s.id === id)?.where;
}

/** Points to where shared copy is edited. */
export function SharedNote({ children, href, cta }: { children: React.ReactNode; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 px-4 py-3 text-[13px] text-muted-foreground">
      <span>{children}</span>
      <Link href={href} className="inline-flex items-center gap-1 font-medium text-brand-strong hover:underline">
        {cta} <ArrowRight className="size-3.5" />
      </Link>
    </div>
  );
}

/** Warns when a phrase meant to be highlighted no longer appears in its paragraph. */
export function PhraseCheck({ text, phrases, effect = "highlighted" }: { text: string; phrases: string[]; effect?: string }) {
  const missing = phrases.filter((p) => p.trim() && !text.includes(p));
  if (!missing.length) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-800">
      <AlertTriangle className="mt-px size-4 shrink-0" />
      <p>
        Not found in the paragraph, so {missing.length === 1 ? "it" : "they"} won&apos;t be {effect}:{" "}
        {missing.map((m, i) => (
          <span key={i}>
            {i > 0 && ", "}“<span className="font-medium">{m}</span>”
          </span>
        ))}
      </p>
    </div>
  );
}
