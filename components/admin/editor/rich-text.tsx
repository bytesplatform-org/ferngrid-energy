"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { BackgroundColor, Color, FontFamily, FontSize, LineHeight, TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Plus,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/admin/ui/popover";
import { Tooltip } from "@/components/admin/ui/tooltip";

/** The site's palette first, then a few neutrals and accents. */
const COLORS = [
  { label: "Fern", value: "#87a96b" },
  { label: "Deep fern", value: "#4a6438" },
  { label: "Carbon", value: "#12160a" },
  { label: "Paper", value: "#f8f9f7" },
  { label: "Black", value: "#000000" },
  { label: "Dark grey", value: "#52525b" },
  { label: "Grey", value: "#a1a1aa" },
  { label: "White", value: "#ffffff" },
  { label: "Amber", value: "#d97706" },
  { label: "Red", value: "#dc2626" },
  { label: "Blue", value: "#2563eb" },
  { label: "Teal", value: "#0d9488" },
];

const HIGHLIGHTS = [
  { label: "Fern", value: "#cfe0bf" },
  { label: "Yellow", value: "#fef08a" },
  { label: "Peach", value: "#fed7aa" },
  { label: "Pink", value: "#fbcfe8" },
  { label: "Sky", value: "#bae6fd" },
  { label: "Grey", value: "#e4e4e7" },
];

const FONTS = [
  { label: "Default", value: "" },
  { label: "Inter", value: "var(--font-inter)" },
  { label: "Dosis", value: "var(--font-dosis)" },
  { label: "Geist Mono", value: "var(--font-geist-mono)" },
];

/** Font sizes relative to the block's own size, so a heading stays a heading. */
const SIZES = ["0.75em", "0.875em", "1em", "1.125em", "1.25em", "1.5em", "1.75em", "2em", "2.5em", "3em"];
const LINE_HEIGHTS = ["1", "1.15", "1.3", "1.5", "1.75", "2"];

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain text → editor HTML (one paragraph per line). */
export function textToHtml(text: string): string {
  return text
    .split("\n")
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

/** The editor's HTML holds no formatting at all (only paragraphs and line breaks). */
function plainText(html: string): string | null {
  const stripped = html.replace(/<\/?p>|<br\s*\/?>/g, "");
  if (stripped.includes("<")) return null;
  return html
    .replace(/<\/p><p>/g, "\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/?p>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * Google-Docs-style rich text for one field. Calls `onChange(html, text)` with
 * html = null when the text has no formatting left (the field goes back to
 * plain text and the site's own markup).
 */
export function RichText({
  initialHtml,
  onChange,
  multiline,
  disabled,
}: {
  initialHtml: string;
  onChange: (html: string | null, text: string) => void;
  multiline: boolean;
  disabled?: boolean;
}) {
  // The editor keeps the callback it was created with: call the latest one.
  const change = useRef(onChange);
  useLayoutEffect(() => {
    change.current = onChange;
  });
  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: false,
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
        bulletList: multiline ? undefined : false,
        orderedList: multiline ? undefined : false,
        listItem: multiline ? undefined : false,
        listKeymap: multiline ? undefined : false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      TextStyle,
      Color,
      BackgroundColor,
      FontFamily,
      FontSize,
      LineHeight,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["paragraph"] }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: "fg-rich min-h-[140px] px-4 py-3 text-[15px] leading-relaxed outline-none",
        "aria-label": "Text",
      },
    },
    onUpdate: ({ editor: e }) => {
      const html = e.getHTML();
      const plain = plainText(html);
      change.current(plain === null ? html : null, plain ?? e.getText({ blockSeparator: "\n" }));
    },
  });

  if (!editor) return <div className="h-[200px] animate-pulse rounded-xl border border-border bg-zinc-50" />;

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-white", disabled && "opacity-60")}>
      <Toolbar editor={editor} multiline={multiline} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ editor, multiline, disabled }: { editor: Editor; multiline: boolean; disabled?: boolean }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      bullet: multiline && e.isActive("bulletList"),
      ordered: multiline && e.isActive("orderedList"),
      align: (["left", "center", "right", "justify"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
      font: (e.getAttributes("textStyle").fontFamily as string | undefined) ?? "",
      size: (e.getAttributes("textStyle").fontSize as string | undefined) ?? "1em",
      lineHeight: (e.getAttributes("textStyle").lineHeight as string | undefined) ?? "",
      color: (e.getAttributes("textStyle").color as string | undefined) ?? "",
      highlight: (e.getAttributes("highlight").color as string | undefined) ?? "",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      // One-line fields have no lists (the listItem node doesn't exist there).
      canSink: multiline && e.can().sinkListItem("listItem"),
      canLift: multiline && e.can().liftListItem("listItem"),
    }),
  });
  const chain = () => editor.chain().focus();
  const sizeIndex = Math.max(0, SIZES.indexOf(s.size));
  const stepSize = (d: number) => {
    const next = SIZES[Math.min(SIZES.length - 1, Math.max(0, (SIZES.includes(s.size) ? sizeIndex : 2) + d))];
    if (next === "1em") chain().unsetFontSize().run();
    else chain().setFontSize(next).run();
  };

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      className={cn("flex flex-wrap items-center gap-0.5 border-b border-border bg-zinc-50/80 px-1.5 py-1", disabled && "pointer-events-none")}
    >
      <Tool label="Undo (⌘Z)" onClick={() => chain().undo().run()} disabled={!s.canUndo}>
        <Undo2 />
      </Tool>
      <Tool label="Redo (⇧⌘Z)" onClick={() => chain().redo().run()} disabled={!s.canRedo}>
        <Redo2 />
      </Tool>
      <Divider />
      <select
        aria-label="Font"
        value={s.font}
        onChange={(e) => (e.target.value ? chain().setFontFamily(e.target.value).run() : chain().unsetFontFamily().run())}
        className="h-7 rounded-md border-0 bg-transparent px-1.5 text-[12px] hover:bg-zinc-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        {FONTS.map((f) => (
          <option key={f.label} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      <Divider />
      <Tool label="Smaller text" onClick={() => stepSize(-1)} disabled={sizeIndex === 0 && SIZES.includes(s.size)}>
        <Minus />
      </Tool>
      <span className="w-12 text-center text-[11px] tabular text-muted-foreground" title="Size relative to the block">
        {s.size === "1em" ? "100%" : `${Math.round(parseFloat(s.size) * 100)}%`}
      </span>
      <Tool label="Larger text" onClick={() => stepSize(1)} disabled={sizeIndex === SIZES.length - 1}>
        <Plus />
      </Tool>
      <Divider />
      <Tool label="Bold (⌘B)" active={s.bold} onClick={() => chain().toggleBold().run()}>
        <Bold />
      </Tool>
      <Tool label="Italic (⌘I)" active={s.italic} onClick={() => chain().toggleItalic().run()}>
        <Italic />
      </Tool>
      <Tool label="Underline (⌘U)" active={s.underline} onClick={() => chain().toggleUnderline().run()}>
        <UnderlineIcon />
      </Tool>
      <Tool label="Strikethrough" active={s.strike} onClick={() => chain().toggleStrike().run()}>
        <Strikethrough />
      </Tool>
      <ColorTool
        label="Text colour"
        icon={<Baseline />}
        value={s.color}
        colors={COLORS}
        onPick={(c) => (c ? chain().setColor(c).run() : chain().unsetColor().run())}
      />
      <ColorTool
        label="Highlight colour"
        icon={<Highlighter />}
        value={s.highlight}
        colors={HIGHLIGHTS}
        onPick={(c) => (c ? chain().setHighlight({ color: c }).run() : chain().unsetHighlight().run())}
      />
      <LinkTool editor={editor} active={s.link} />
      <Divider />
      <Tool label="Align left" active={s.align === "left"} onClick={() => chain().setTextAlign("left").run()}>
        <AlignLeft />
      </Tool>
      <Tool label="Align centre" active={s.align === "center"} onClick={() => chain().setTextAlign("center").run()}>
        <AlignCenter />
      </Tool>
      <Tool label="Align right" active={s.align === "right"} onClick={() => chain().setTextAlign("right").run()}>
        <AlignRight />
      </Tool>
      <Tool label="Justify" active={s.align === "justify"} onClick={() => chain().setTextAlign("justify").run()}>
        <AlignJustify />
      </Tool>
      <select
        aria-label="Line spacing"
        title="Line spacing"
        value={s.lineHeight}
        onChange={(e) => (e.target.value ? chain().setLineHeight(e.target.value).run() : chain().unsetLineHeight().run())}
        className="h-7 rounded-md border-0 bg-transparent px-1.5 text-[12px] hover:bg-zinc-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        <option value="">Spacing</option>
        {LINE_HEIGHTS.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
      {multiline && (
        <>
          <Divider />
          <Tool label="Bulleted list" active={s.bullet} onClick={() => chain().toggleBulletList().run()}>
            <List />
          </Tool>
          <Tool label="Numbered list" active={s.ordered} onClick={() => chain().toggleOrderedList().run()}>
            <ListOrdered />
          </Tool>
          <Tool label="Decrease indent" onClick={() => chain().liftListItem("listItem").run()} disabled={!s.canLift}>
            <IndentDecrease />
          </Tool>
          <Tool label="Increase indent" onClick={() => chain().sinkListItem("listItem").run()} disabled={!s.canSink}>
            <IndentIncrease />
          </Tool>
        </>
      )}
      <Divider />
      <Tool label="Clear formatting" onClick={() => chain().unsetAllMarks().unsetTextAlign().clearNodes().run()}>
        <RemoveFormatting />
      </Tool>
    </div>
  );
}

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onClick}
        className={cn(
          "inline-flex size-7 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-200/70 disabled:opacity-35 disabled:hover:bg-transparent [&_svg]:size-4",
          active && "bg-primary-soft text-brand-strong hover:bg-primary-soft",
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-zinc-200" />;
}

function ColorTool({
  label,
  icon,
  value,
  colors,
  onPick,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  colors: { label: string; value: string }[];
  onPick: (color: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const pick = (c: string | null) => {
    onPick(c);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content={label}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            onMouseDown={(e) => e.preventDefault()}
            className="relative inline-flex size-7 flex-col items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-200/70 [&_svg]:size-4"
          >
            {icon}
            <span className="absolute inset-x-1.5 bottom-0.5 h-[3px] rounded-full" style={{ background: value || "transparent" }} />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-56 p-3" onOpenAutoFocus={(e) => e.preventDefault()}>
        <div className="mb-2 text-[12px] font-medium">{label}</div>
        <div className="grid grid-cols-6 gap-1.5">
          {colors.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              aria-label={c.label}
              onClick={() => pick(c.value)}
              className={cn("size-7 rounded-md border border-zinc-200 hover:scale-110", value.toLowerCase() === c.value && "ring-2 ring-ring ring-offset-1")}
              style={{ background: c.value }}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2 text-[12px] text-muted-foreground">
            <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#87a96b"} onChange={(e) => onPick(e.target.value)} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" />
            Custom
          </label>
          <Button size="sm" variant="ghost" onClick={() => pick(null)}>
            None
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function LinkTool({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState("");
  const [newTab, setNewTab] = useState(false);
  const apply = () => {
    const url = href.trim();
    if (!url) editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url, target: newTab ? "_blank" : null }).run();
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (o) {
          const attrs = editor.getAttributes("link");
          setHref((attrs.href as string | undefined) ?? "");
          setNewTab(attrs.target === "_blank");
        }
        setOpen(o);
      }}
    >
      <Tooltip content="Link (⌘K)">
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Link"
            aria-pressed={active}
            onMouseDown={(e) => e.preventDefault()}
            className={cn("inline-flex size-7 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-200/70 [&_svg]:size-4", active && "bg-primary-soft text-brand-strong")}
          >
            <Link2 />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-72 space-y-2.5 p-3">
        <Input
          autoFocus
          value={href}
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="https://… or /contact"
          aria-label="Link address"
        />
        <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
          <input type="checkbox" checked={newTab} onChange={(e) => setNewTab(e.target.checked)} /> Open in a new tab
        </label>
        <div className="flex justify-end gap-2">
          {active && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                setOpen(false);
              }}
            >
              Remove
            </Button>
          )}
          <Button size="sm" onClick={apply}>
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
