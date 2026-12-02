/**
 * Per-field design overrides for the page copy ("blocks"), shared by the admin
 * editor, the server actions and the website. A field without a style renders
 * exactly as the hand-built section does; a style can replace its markup with
 * rich text, change its HTML tag, swap its animation for a preset and add CSS
 * scoped to that one block.
 */

export const BLOCK_TAGS = ["h2", "h3", "h4", "h5", "h6", "p", "span", "div", "blockquote"] as const;
export type BlockTag = (typeof BLOCK_TAGS)[number];

/** Tags that may only hold inline content (rich text is flattened to lines inside them). */
export const INLINE_TAGS = new Set<BlockTag>(["h2", "h3", "h4", "h5", "h6", "p", "span"]);

export const TAG_LABELS: Record<BlockTag, string> = {
  h2: "Heading 2",
  h3: "Heading 3",
  h4: "Heading 4",
  h5: "Heading 5",
  h6: "Heading 6",
  p: "Paragraph",
  span: "Inline text (span)",
  div: "Block (div)",
  blockquote: "Quote",
};

export const ANIM_PRESETS = [
  { id: "builtin", label: "Built-in", hint: "The section's own animation (default)." },
  { id: "none", label: "None", hint: "Shown straight away, no motion." },
  { id: "fade-up", label: "Fade up", hint: "Rises a little while fading in. The most common choice." },
  { id: "fade-in", label: "Fade in", hint: "Fades in where it is." },
  { id: "slide-left", label: "Slide from left", hint: "Slides in from the left." },
  { id: "slide-right", label: "Slide from right", hint: "Slides in from the right." },
  { id: "scale-in", label: "Scale in", hint: "Grows slightly into place." },
  { id: "blur-in", label: "Blur in", hint: "Comes into focus." },
  { id: "word-reveal", label: "Word by word", hint: "Each word rises in, one after another." },
  { id: "letter-cascade", label: "Letter cascade", hint: "Letters flip up one by one. Best for short titles." },
  { id: "typewriter", label: "Typewriter", hint: "Letters appear one at a time, like typing." },
  { id: "highlight-sweep", label: "Highlight sweep", hint: "A fern highlight sweeps under the text." },
  { id: "underline-draw", label: "Underline draw", hint: "An underline draws in under the text." },
] as const;
export type AnimPreset = (typeof ANIM_PRESETS)[number]["id"];
export const isAnimPreset = (v: unknown): v is AnimPreset => ANIM_PRESETS.some((p) => p.id === v);

export type AnimTrigger = "scroll" | "load";

export type BlockAnimation = {
  preset: AnimPreset;
  /** seconds */
  duration: number;
  /** seconds */
  delay: number;
  /** seconds between words/letters (split presets) */
  stagger: number;
  trigger: AnimTrigger;
};

export const DEFAULT_ANIMATION: BlockAnimation = { preset: "builtin", duration: 0.9, delay: 0, stagger: 0.04, trigger: "scroll" };

export type BlockStyle = {
  /** Sanitized rich text (from the editor's formatting toolbar). */
  html?: string;
  tag?: BlockTag;
  anim?: BlockAnimation;
  /** Raw CSS for this block only; `&` is the block (nested CSS). Platinum. */
  css?: string;
  /** Name of the design template this style came from (informational). */
  template?: string;
};

/** A path array → the key used in content_styles ("about.hero.statement"). */
export const pathKey = (path: readonly (string | number)[]) => path.join(".");

/** True when the style changes nothing (so the block renders as built). */
export function isEmptyStyle(s: BlockStyle | null | undefined): boolean {
  return !s || (!s.html && !s.tag && !s.css && (!s.anim || s.anim.preset === "builtin"));
}

/** True when the block's markup must be replaced (rather than just wrapped for CSS). */
export function replacesMarkup(s: BlockStyle): boolean {
  return !!s.html || !!s.tag || (!!s.anim && s.anim.preset !== "builtin");
}

const clamp = (n: unknown, min: number, max: number, fallback: number) => {
  const v = typeof n === "number" && Number.isFinite(n) ? n : fallback;
  return Math.min(max, Math.max(min, v));
};

export function cleanAnimation(a: unknown): BlockAnimation | undefined {
  if (!a || typeof a !== "object") return undefined;
  const o = a as Record<string, unknown>;
  if (!isAnimPreset(o.preset)) return undefined;
  return {
    preset: o.preset,
    duration: clamp(o.duration, 0.1, 4, DEFAULT_ANIMATION.duration),
    delay: clamp(o.delay, 0, 5, 0),
    stagger: clamp(o.stagger, 0, 0.5, DEFAULT_ANIMATION.stagger),
    trigger: o.trigger === "load" ? "load" : "scroll",
  };
}

/* ---- custom CSS ----------------------------------------------------------- */

export const CSS_MAX = 4000;

/**
 * Checks a block's CSS. It's placed inside `[data-fgb="…"] { … }`, so it can
 * only reach this block: plain declarations style the block itself, nested
 * rules (`& strong { … }`, `@media …`) its contents. Rules that load or run
 * anything, or that could close the wrapper early, are refused.
 */
export function cssProblem(css: string): string | null {
  if (css.length > CSS_MAX) return `Keep the CSS under ${CSS_MAX} characters.`;
  // "<" never appears in valid CSS, and without it the <style> tag can't be closed.
  if (css.includes("<")) return "HTML (\"<\") isn't allowed in CSS.";
  if (/@(import|charset|namespace|font-face|layer|property|keyframes|page|container)\b/i.test(css)) return "Only @media and @supports rules are allowed.";
  if (/url\s*\(|image-set\s*\(|expression\s*\(|javascript:|behavior\s*:|-moz-binding/i.test(css)) return "Images and external files (url(), image-set()) aren't allowed in block CSS.";
  if (/\\/.test(css)) return "Backslash escapes aren't allowed.";
  let depth = 0;
  for (const ch of css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""')) {
    if (ch === "{") depth++;
    else if (ch === "}" && --depth < 0) return "There's a } without a matching {.";
  }
  if (depth !== 0) return "There's a { without a matching }.";
  return null;
}

/** Short, stable id for a block's CSS scope. */
export function blockId(key: string): string {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** The block's CSS wrapped in its scope (call only on CSS that passed cssProblem). */
export function scopedCss(id: string, css: string): string {
  return `[data-fgb="${id}"]{${css}}`;
}

/* ---- rich text ------------------------------------------------------------ */

/** Plain text of rich HTML (for alt/aria/metadata and the plain field value). */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|h\d|blockquote|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/**
 * Rich HTML flattened for an inline-only tag (a heading or paragraph can't hold
 * paragraphs or lists): paragraphs and list items become lines.
 */
export function inlineHtml(html: string): string {
  return html
    .replace(/<\/p>\s*<p[^>]*>/gi, "<br>")
    .replace(/<\/?p[^>]*>/gi, "")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>\s*/gi, "<br>")
    .replace(/<\/?(ul|ol)[^>]*>/gi, "")
    .replace(/(<br>\s*)+$/i, "");
}
