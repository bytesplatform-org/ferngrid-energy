/**
 * Lays saved content over the defaults, keeping the defaults' shape: unknown
 * keys are dropped, a value of the wrong type falls back to the default, and
 * fields added to lib/content.ts later appear with their default text.
 */
export function mergeShape<T>(defaults: T, saved: unknown): T {
  if (saved === undefined || saved === null) return defaults;
  if (Array.isArray(defaults)) {
    if (!Array.isArray(saved)) return defaults;
    const template = defaults[0];
    return saved.map((item, i) => (template === undefined ? item : mergeShape(defaults[i] ?? template, item))) as T;
  }
  if (defaults && typeof defaults === "object") {
    if (typeof saved !== "object" || Array.isArray(saved)) return defaults;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(defaults as Record<string, unknown>)) out[k] = mergeShape(v, (saved as Record<string, unknown>)[k]);
    // Optional fields the defaults don't carry (e.g. a button's `visible`, a media `replacement`).
    for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
      if (!(k in out) && (typeof v === "boolean" || typeof v === "string" || typeof v === "number")) out[k] = v;
    }
    return out as T;
  }
  return (typeof saved === typeof defaults ? saved : defaults) as T;
}
