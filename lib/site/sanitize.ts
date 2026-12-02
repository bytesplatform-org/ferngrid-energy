import "server-only";
import sanitizeHtml from "sanitize-html";
import { BLOCK_TAGS, cleanAnimation, cssProblem, isEmptyStyle, type BlockStyle, type BlockTag } from "./style";

const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i, /^var\(--color-[a-z-]+\)$/];

/**
 * The formatting the editor's toolbar can produce, and nothing else: no
 * scripts, event handlers, iframes, images or arbitrary styles.
 */
const RICH_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "a", "span", "mark", "ul", "ol", "li", "sup", "sub"],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    span: ["style"],
    mark: ["style", "data-color"],
    p: ["style"],
    li: ["style"],
    ol: ["start"],
  },
  allowedStyles: {
    "*": {
      color: COLOR,
      "background-color": COLOR,
      "text-align": [/^(left|right|center|justify)$/],
      "font-size": [/^\d{1,3}(\.\d+)?(px|rem|em)$/],
      "line-height": [/^\d(\.\d+)?$/],
      "font-family": [/^(var\(--font-(inter|dosis|geist-mono)\)|Inter|Dosis|"?Geist Mono"?)(,\s*[\w\s"-]+)*$/i],
    },
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, ...(attribs.target === "_blank" ? { rel: "noopener noreferrer" } : {}) },
    }),
  },
};

export function sanitizeRichHtml(html: string): string {
  return sanitizeHtml(html.slice(0, 20_000), RICH_OPTIONS).trim();
}

/**
 * Rebuilds a block style from untrusted input. Returns null for "no style".
 * Throws with a readable message when the CSS is unsafe, or when CSS is set
 * but `allowCss` is false (Gold plan).
 */
export function cleanBlockStyle(raw: unknown, { allowCss }: { allowCss: boolean }): BlockStyle | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const style: BlockStyle = {};
  if (typeof o.html === "string" && o.html.trim()) {
    const html = sanitizeRichHtml(o.html);
    if (html) style.html = html;
  }
  if (typeof o.tag === "string" && (BLOCK_TAGS as readonly string[]).includes(o.tag)) style.tag = o.tag as BlockTag;
  const anim = cleanAnimation(o.anim);
  if (anim && anim.preset !== "builtin") style.anim = anim;
  if (typeof o.css === "string" && o.css.trim()) {
    if (!allowCss) throw new Error("Custom CSS is part of the Platinum plan.");
    const problem = cssProblem(o.css);
    if (problem) throw new Error(problem);
    style.css = o.css.trim();
  }
  if (typeof o.template === "string" && o.template.trim()) style.template = o.template.trim().slice(0, 80);
  return isEmptyStyle(style) ? null : style;
}
