import * as React from "react";
import { cn } from "@/lib/admin/utils";
import { Label } from "@/components/admin/ui/label";

/** A labelled form control with an optional hint (or counter) and error, for the database-backed editors. */
export function Field({
  label,
  htmlFor,
  hint,
  tone = "muted",
  error,
  aside,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: React.ReactNode;
  tone?: "muted" | "ok" | "warn";
  error?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={htmlFor}>{label}</Label>
        {aside}
      </div>
      {children}
      {error ? (
        <p className="text-[12px] text-red-600" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className={cn("text-[12px]", tone === "warn" ? "text-amber-700" : tone === "ok" ? "text-emerald-700" : "text-muted-foreground")}>{hint}</p>
      )}
    </div>
  );
}

/** Saves on ⌘S / Ctrl+S while `enabled`. */
export function useSaveShortcut(enabled: boolean, save: () => void) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (enabled) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, save]);
}

/** Warns before leaving the page with unsaved changes. */
export function useLeaveWarning(dirty: boolean) {
  React.useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}
