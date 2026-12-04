"use client";
import { useState } from "react";
import { cn } from "@/lib/admin/utils";
import type { Facet } from "@/lib/marketing/audience";

/** A filter as a row of toggle chips, each with how many people have that value. Hidden when there's no data for it. */
export function FilterChips({
  label,
  options,
  value,
  onChange,
  labelOf,
  max = 10,
}: {
  label: string;
  options: Facet[];
  value: string[];
  onChange: (next: string[]) => void;
  labelOf?: (v: string) => string;
  max?: number;
}) {
  const [all, setAll] = useState(false);
  if (!options.length) return null;
  // Keep chosen values visible even when they'd be past "more".
  const shown = all ? options : options.filter((o, i) => i < max || value.includes(o.value));
  return (
    <div className="space-y-1.5">
      <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className={cn(
                "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] transition-colors",
                on ? "border-dark bg-dark text-white" : "border-border bg-card text-zinc-700 hover:bg-muted",
              )}
            >
              <span className="truncate">{labelOf?.(o.value) ?? o.value}</span>
              <span className={cn("tabular-nums", on ? "text-white/70" : "text-muted-foreground")}>{o.count}</span>
            </button>
          );
        })}
        {options.length > max && (
          <button type="button" onClick={() => setAll((a) => !a)} className="rounded-full px-2 py-1 text-[12px] font-medium text-primary hover:underline">
            {all ? "Show less" : `+${options.length - shown.length} more`}
          </button>
        )}
      </div>
    </div>
  );
}

/** One of a few options (Any / Yes / No), as small segmented buttons. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
      <div className="inline-flex flex-wrap gap-0.5 rounded-lg border border-border bg-card p-0.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
              value === o.value ? "bg-dark text-white" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
