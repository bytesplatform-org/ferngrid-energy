/**
 * Image sizes travel with the URL as a fragment ("…/cover-3f2a.webp#1200x800").
 * The media picker adds it when it inserts an image, so the renderer can use
 * next/image (which needs a width and height) without a lookup. Browsers never
 * send the fragment, so the URL still works anywhere else.
 */
export function withSize(url: string, width: number, height: number): string {
  return `${stripSize(url)}#${Math.round(width)}x${Math.round(height)}`;
}

export function stripSize(url: string): string {
  return url.replace(/#\d+x\d+$/, "");
}

export function parseImageUrl(url: string): { src: string; width: number | null; height: number | null } {
  const m = /#(\d+)x(\d+)$/.exec(url);
  if (!m) return { src: url, width: null, height: null };
  const width = Number(m[1]);
  const height = Number(m[2]);
  const ok = width > 0 && height > 0 && width <= 20_000 && height <= 20_000;
  return { src: stripSize(url), width: ok ? width : null, height: ok ? height : null };
}
