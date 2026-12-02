"use client";
import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, CornerDownRight, Eye, EyeOff, Plus, Sparkles, Trash2, Type } from "lucide-react";
import { NAV } from "@/lib/content";
import { cn, wordCount, type Path } from "@/lib/admin/utils";
import { ANIM_PRESETS, isEmptyStyle, type BlockStyle } from "@/lib/site/style";
import { Button } from "@/components/admin/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Switch } from "@/components/admin/ui/switch";
import { Textarea } from "@/components/admin/ui/textarea";
import { Tooltip } from "@/components/admin/ui/tooltip";
import { LockChip } from "@/components/admin/shell/plan";
import { useEditor } from "./editor";

/* ---- layout ------------------------------------------------------------ */

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <div className="space-y-5 px-5 pb-5">{children}</div>
    </Card>
  );
}

export function FieldGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid gap-5 md:grid-cols-2", className)}>{children}</div>;
}

function FieldLabel({
  htmlFor,
  label,
  edited,
  extra,
  locked,
  format,
}: {
  htmlFor?: string;
  label: string;
  edited?: boolean;
  extra?: React.ReactNode;
  locked?: boolean;
  /** Path of a text field: shows its design badge and the Format button. */
  format?: { path: Path; multiline: boolean };
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={htmlFor} className="flex min-w-0 items-center gap-1.5 text-[13px]">
        {label}
        {edited && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-medium leading-4 text-amber-700">Edited</span>}
        {locked && <LockChip label="Not in your plan" />}
        {format && <StyleBadge path={format.path} />}
      </Label>
      <span className="flex shrink-0 items-center gap-2">
        {extra && <span className="text-[11px] text-muted-foreground tabular">{extra}</span>}
        {format && <FormatButton path={format.path} label={label} multiline={format.multiline} />}
      </span>
    </div>
  );
}

/** What a field's design override changes, in a few words. */
function describeStyle(s: BlockStyle): string {
  const parts: string[] = [];
  if (s.html) parts.push("formatted");
  if (s.tag) parts.push(`<${s.tag}>`);
  if (s.anim) parts.push(ANIM_PRESETS.find((p) => p.id === s.anim!.preset)?.label.toLowerCase() ?? "animated");
  if (s.css) parts.push("CSS");
  return parts.join(" · ");
}

function StyleBadge({ path }: { path: Path }) {
  const { getStyle } = useEditor();
  const style = getStyle(path);
  if (isEmptyStyle(style)) return null;
  return (
    <span title={style!.template ? `Template: ${style!.template}` : undefined} className="inline-flex items-center gap-1 truncate rounded-full bg-primary-soft px-1.5 text-[10px] font-medium leading-4 text-brand-strong">
      <Sparkles className="size-2.5" /> {describeStyle(style!)}
    </span>
  );
}

/** Opens the format panel (rich text, tag, animation, CSS, templates) for a field. */
export function FormatButton({ path, label, multiline, compact = false }: { path: Path; label: string; multiline: boolean; compact?: boolean }) {
  const { openBlock, isLocked } = useEditor();
  if (isLocked(path)) return null;
  return (
    <Tooltip content="Format: rich text, tag, animation, CSS">
      <Button
        type="button"
        size={compact ? "icon-sm" : "sm"}
        variant="ghost"
        className={cn("text-muted-foreground hover:text-foreground", !compact && "h-6 gap-1 px-1.5 text-[11px]")}
        onClick={() => openBlock({ path, label, multiline })}
        aria-label={`Format ${label}`}
      >
        <Type className="size-3.5" />
        {!compact && "Format"}
      </Button>
    </Tooltip>
  );
}

/** Formatted text can't be edited in a plain input: show it, and open the panel on click. */
function RichPreview({ path, label, multiline, html }: { path: Path; label: string; multiline: boolean; html: string }) {
  const { openBlock } = useEditor();
  return (
    <button
      type="button"
      onClick={() => openBlock({ path, label, multiline })}
      className="fg-rich block w-full rounded-md border border-input bg-zinc-50/60 px-3 py-2 text-left text-sm leading-relaxed hover:border-zinc-300"
      title="Formatted text: click to edit"
    >
      <span dangerouslySetInnerHTML={{ __html: html }} />
    </button>
  );
}

function Hint({ children }: { children?: React.ReactNode }) {
  return children ? <p className="text-[12px] leading-snug text-muted-foreground">{children}</p> : null;
}

/* ---- single values ----------------------------------------------------- */

export function TextField({
  label,
  path,
  hint,
  placeholder,
  className,
  type = "text",
}: {
  label: string;
  path: Path;
  hint?: React.ReactNode;
  placeholder?: string;
  className?: string;
  type?: "text" | "email" | "tel" | "url";
}) {
  const { get, update, isEdited, isLocked, getStyle } = useEditor();
  const id = useId();
  const value = String(get(path) ?? "");
  const locked = isLocked(path);
  const html = getStyle(path)?.html;
  // Emails, phone numbers and links are used as values, not shown as styled copy.
  const formattable = type === "text";
  return (
    <div className={cn("space-y-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} edited={isEdited(path)} locked={locked} format={formattable ? { path, multiline: false } : undefined} />
      {html && formattable ? (
        <RichPreview path={path} label={label} multiline={false} html={html} />
      ) : (
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={locked}
        onChange={(e) => update(path, e.target.value)}
        className="h-10 bg-zinc-50/60"
      />
      )}
      <Hint>{hint}</Hint>
    </div>
  );
}

export function TextAreaField({
  label,
  path,
  hint,
  rows = 4,
  className,
}: {
  label: string;
  path: Path;
  hint?: React.ReactNode;
  rows?: number;
  className?: string;
}) {
  const { get, update, isEdited, isLocked, getStyle } = useEditor();
  const id = useId();
  const value = String(get(path) ?? "");
  const locked = isLocked(path);
  const html = getStyle(path)?.html;
  return (
    <div className={cn("space-y-1.5", className)}>
      <FieldLabel htmlFor={id} label={label} edited={isEdited(path)} extra={`${wordCount(value)} words`} locked={locked} format={{ path, multiline: true }} />
      {html ? (
        <RichPreview path={path} label={label} multiline html={html} />
      ) : (
        <Textarea
          id={id}
          rows={rows}
          value={value}
          disabled={locked}
          onChange={(e) => update(path, e.target.value)}
          className="bg-zinc-50/60 leading-relaxed"
        />
      )}
      <Hint>{hint}</Hint>
    </div>
  );
}

/** Label of a `{ label, href }` button; the destination is fixed and shown read-only. */
export function LinkLabelField({ label, path, className }: { label: string; path: Path; className?: string }) {
  const { get } = useEditor();
  const href = String(get([...path, "href"]) ?? "");
  return <TextField label={label} path={[...path, "label"]} className={className} hint={<>Links to <code className="rounded bg-muted px-1 py-px text-[11px]">{href}</code></>} />;
}

const CUSTOM = "__custom";

/**
 * A button on the site: its text, where it links (a site page or any URL), and
 * whether it's shown. `path` points at a `{ label, href, visible }` object.
 */
export function ButtonField({ title, path, className }: { title: string; path: Path; className?: string }) {
  const { get, update, isEdited } = useEditor();
  const id = useId();
  const label = String(get([...path, "label"]) ?? "");
  const href = String(get([...path, "href"]) ?? "");
  const visible = get([...path, "visible"]) !== false;
  const isPage = NAV.some((n) => n.href === href);
  const [custom, setCustom] = useState(!isPage);
  const mode = custom ? CUSTOM : href;
  return (
    <div className={cn("space-y-3 rounded-xl border border-border p-4", !visible && "bg-zinc-50", isEdited(path) && "border-amber-300/80", className)}>
      <div className="flex items-center justify-between gap-3">
        <FieldLabel label={title} edited={isEdited(path)} />
        <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
          {visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          {visible ? "Shown" : "Hidden"}
          <Switch checked={visible} onCheckedChange={(v) => update([...path, "visible"], v)} aria-label={`Show ${title}`} />
        </label>
      </div>
      <div className={cn("grid gap-3", !visible && "opacity-60")}>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-label`} className="text-[12px] text-muted-foreground">Button text</Label>
          <Input id={`${id}-label`} value={label} onChange={(e) => update([...path, "label"], e.target.value)} className="h-10 bg-zinc-50/60" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-link`} className="text-[12px] text-muted-foreground">Links to</Label>
          <div className="relative">
            <select
              id={`${id}-link`}
              value={mode}
              onChange={(e) => {
                const v = e.target.value;
                setCustom(v === CUSTOM);
                if (v !== CUSTOM) update([...path, "href"], v);
              }}
              className="h-10 w-full appearance-none rounded-md border border-input bg-zinc-50/60 pl-3 pr-9 text-sm focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              {NAV.map((n) => (
                <option key={n.href} value={n.href}>
                  {n.label} page ({n.href})
                </option>
              ))}
              <option value={CUSTOM}>Another address…</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          {custom && (
            <Input
              aria-label="Link address"
              value={href}
              placeholder="https://… or /page#section"
              onChange={(e) => update([...path, "href"], e.target.value)}
              className="h-10 bg-zinc-50/60"
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ---- lists ------------------------------------------------------------- */

function RowActions({
  index,
  count,
  onMove,
  onRemove,
  canRemove,
  canMove = true,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  canRemove: boolean;
  canMove?: boolean;
}) {
  if (!canMove && !canRemove) return null;
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {canMove && (
        <>
          <Tooltip content="Move up">
            <Button size="icon-sm" variant="ghost" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label="Move up">
              <ArrowUp />
            </Button>
          </Tooltip>
          <Tooltip content="Move down">
            <Button size="icon-sm" variant="ghost" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label="Move down">
              <ArrowDown />
            </Button>
          </Tooltip>
        </>
      )}
      {canRemove && (
        <Tooltip content="Remove">
          <Button size="icon-sm" variant="ghost" className="text-zinc-500 hover:bg-red-50 hover:text-red-600" onClick={() => onRemove(index)} aria-label="Remove">
            <Trash2 />
          </Button>
        </Tooltip>
      )}
    </div>
  );
}

function useList<T>(path: Path) {
  const { get, update, reorderStyles } = useEditor();
  const items = (get(path) as T[] | undefined) ?? [];
  const indexes = items.map((_, i) => i);
  return {
    items,
    set: (next: T[]) => update(path, next),
    move: (from: number, to: number) => {
      const next = [...items];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      update(path, next);
      // Designs follow their item.
      const order = [...indexes];
      const [o] = order.splice(from, 1);
      order.splice(to, 0, o);
      reorderStyles(path, order);
    },
    remove: (i: number) => {
      update(path, items.filter((_, j) => j !== i));
      reorderStyles(path, indexes.filter((j) => j !== i));
    },
    add: (item: T) => update(path, [...items, item]),
  };
}

/**
 * An editable list of strings (bullets, labels, highlight phrases).
 * `fixed`: the site's layout expects exactly this many items, so no add/remove.
 */
export function StringListField({
  label,
  path,
  hint,
  itemLabel = "Item",
  multiline = false,
  fixed = false,
  pinned = false,
  addLabel,
}: {
  label: string;
  path: Path;
  hint?: React.ReactNode;
  itemLabel?: string;
  multiline?: boolean;
  fixed?: boolean;
  /** Each item belongs to a fixed spot on the page (e.g. a drawing label): no add, remove or reorder. */
  pinned?: boolean;
  addLabel?: string;
}) {
  const { isEdited, getStyle } = useEditor();
  const list = useList<string>(path);
  return (
    <div className="space-y-2">
      <FieldLabel label={label} edited={isEdited(path)} extra={`${list.items.length} ${list.items.length === 1 ? "item" : "items"}`} />
      <ol className="space-y-2">
        {list.items.map((item, i) => (
          <li key={i} className="flex items-start gap-2">
            <span className="mt-2.5 w-5 shrink-0 text-right text-[12px] text-muted-foreground tabular">{i + 1}.</span>
            {getStyle([...path, i])?.html ? (
              <div className="min-w-0 flex-1">
                <RichPreview path={[...path, i]} label={`${itemLabel} ${i + 1}`} multiline={multiline} html={getStyle([...path, i])!.html!} />
              </div>
            ) : multiline ? (
              <Textarea
                aria-label={`${itemLabel} ${i + 1}`}
                rows={2}
                value={item}
                onChange={(e) => list.set(list.items.map((x, j) => (j === i ? e.target.value : x)))}
                className="min-h-0 flex-1 bg-zinc-50/60"
              />
            ) : (
              <Input
                aria-label={`${itemLabel} ${i + 1}`}
                value={item}
                onChange={(e) => list.set(list.items.map((x, j) => (j === i ? e.target.value : x)))}
                className="h-10 flex-1 bg-zinc-50/60"
              />
            )}
            <div className="mt-1 flex items-center">
              <FormatButton path={[...path, i]} label={`${itemLabel} ${i + 1}`} multiline={multiline} compact />
              <RowActions index={i} count={list.items.length} onMove={list.move} onRemove={list.remove} canRemove={!fixed && !pinned} canMove={!pinned} />
            </div>
          </li>
        ))}
      </ol>
      {!fixed && !pinned && (
        <Button variant="outline" size="sm" onClick={() => list.add("")} className="ml-7">
          <Plus /> {addLabel ?? `Add ${itemLabel.toLowerCase()}`}
        </Button>
      )}
      <Hint>{hint}</Hint>
    </div>
  );
}

/** An editable list of objects, each rendered as a bordered block with its own fields. */
export function ObjectListField<T>({
  label,
  path,
  hint,
  itemTitle,
  newItem,
  addLabel = "Add item",
  fixed = false,
  collapsible = false,
  initiallyOpen,
  itemKey,
  renderItem,
}: {
  label?: string;
  path: Path;
  hint?: React.ReactNode;
  itemTitle: (item: T, index: number) => React.ReactNode;
  newItem?: () => T;
  addLabel?: string;
  fixed?: boolean;
  /** Items start closed and open on click (for long lists like the FAQ). */
  collapsible?: boolean;
  initiallyOpen?: (item: T, index: number) => boolean;
  /** Stable key per item (defaults to its position), so open items stay open while edited or moved. */
  itemKey?: (item: T, index: number) => string;
  renderItem: (itemPath: Path, item: T, index: number) => React.ReactNode;
}) {
  const { isEdited } = useEditor();
  const list = useList<T>(path);
  const keyOf = (item: T, i: number) => itemKey?.(item, i) ?? String(i);
  const [open, setOpen] = useState(() => new Set(list.items.filter((it, i) => initiallyOpen?.(it, i)).map((it) => keyOf(it, list.items.indexOf(it)))));
  const isOpen = (item: T, i: number) => !collapsible || open.has(keyOf(item, i));
  const toggle = (item: T, i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      const k = keyOf(item, i);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  return (
    <div className="space-y-3">
      {label && <FieldLabel label={label} edited={isEdited(path)} extra={`${list.items.length} ${list.items.length === 1 ? "item" : "items"}`} />}
      {list.items.map((item, i) => (
        <div key={keyOf(item, i)} className={cn("rounded-xl border border-border transition-shadow", isEdited([...path, i]) && "border-amber-300/80")}>
          <div className={cn("flex items-center gap-2 bg-zinc-50/70 py-1.5 pl-4 pr-1.5", isOpen(item, i) ? "rounded-t-xl border-b border-border" : "rounded-xl")}>
            {collapsible ? (
              <button
                type="button"
                onClick={() => toggle(item, i)}
                aria-expanded={isOpen(item, i)}
                className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-[13px] font-medium"
              >
                <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen(item, i) && "rotate-90")} />
                <span className="truncate">{itemTitle(item, i)}</span>
              </button>
            ) : (
              <div className="min-w-0 flex-1 truncate text-[13px] font-medium">{itemTitle(item, i)}</div>
            )}
            <RowActions index={i} count={list.items.length} onMove={list.move} onRemove={list.remove} canRemove={!fixed} />
          </div>
          {isOpen(item, i) && <div className="space-y-4 p-4">{renderItem([...path, i], item, i)}</div>}
        </div>
      ))}
      {!fixed && newItem && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const item = newItem();
            list.add(item);
            if (collapsible) setOpen((prev) => new Set(prev).add(keyOf(item, list.items.length)));
          }}
        >
          <Plus /> {addLabel}
        </Button>
      )}
      <Hint>{hint}</Hint>
    </div>
  );
}

export function SubItems({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <CornerDownRight className="mt-2 size-4 shrink-0 text-zinc-300" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
