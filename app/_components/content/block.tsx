"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { blockId, inlineHtml, INLINE_TAGS, pathKey, replacesMarkup, scopedCss, type BlockTag } from "@/lib/site/style";
import { getIn } from "@/lib/site/path";
import { useBlockStyle, useContent } from "./content-provider";
import { playPreset } from "./animate";

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

/**
 * One editable piece of page copy. Without a design override from the admin it
 * renders `children`: the section's own hand-built markup and animation,
 * untouched. With one, it renders the admin's version instead: their rich text
 * (or the plain text) in the chosen tag, with the chosen preset animation and
 * CSS scoped to this block. CSS on its own keeps the built markup and only
 * wraps it.
 *
 * `as` and `className` describe the generic markup used when the built markup
 * is replaced, so it keeps roughly the section's typography. `attrs` go on that
 * element too: pass the section's animation hooks (`data-…` attributes its GSAP
 * code targets) and `aria-hidden`, so the built-in animation still plays on the
 * replaced text when no preset is chosen.
 */
export function Block({
  path,
  as = "p",
  className,
  text,
  attrs,
  children,
}: {
  path: readonly (string | number)[];
  as?: BlockTag | "h1";
  className?: string;
  /** Plain text to show when replaced (defaults to the content at `path`). */
  text?: string;
  attrs?: Record<string, string | boolean | undefined>;
  children: ReactNode;
}) {
  const key = pathKey(path);
  const style = useBlockStyle(key);
  const content = useContent();
  const ref = useRef<HTMLElement>(null);
  const anim = style?.anim;

  useLayoutEffect(() => {
    if (!ref.current || !anim || anim.preset === "builtin") return;
    return playPreset(ref.current, anim);
  }, [anim]);

  if (!style) return <>{children}</>;
  const id = blockId(key);
  const css = style.css ? <style>{scopedCss(id, style.css)}</style> : null;

  if (!replacesMarkup(style)) {
    return (
      <>
        {css}
        <span data-fgb={id} style={{ display: "contents" }}>
          {children}
        </span>
      </>
    );
  }

  const Tag = (style.tag ?? as) as BlockTag;
  const value = text ?? String(getIn(content, path) ?? "");
  let html = style.html ?? escapeHtml(value);
  if (style.html && INLINE_TAGS.has(Tag as BlockTag)) html = inlineHtml(html);
  if (anim && (anim.preset === "highlight-sweep" || anim.preset === "underline-draw")) html = `<span data-fg-sweep>${html}</span>`;

  return (
    <>
      {css}
      <Tag {...attrs} ref={ref as never} data-fgb={id} className={className} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
