/** Media library rules, shared by the upload UI and the server actions that check it again. */

export const MEDIA_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
} as const;

export type MediaType = keyof typeof MEDIA_TYPES;

export const isMediaType = (t: string): t is MediaType => t in MEDIA_TYPES;

/** 5 MB: the same limit the storage bucket enforces. */
export const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export const MEDIA_ALT_MAX = 300;
export const MEDIA_ACCEPT = Object.keys(MEDIA_TYPES).join(",");

export type MediaItem = {
  id: string;
  path: string;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  createdAt: string;
};

export function uploadProblem(file: { type: string; size: number }): string | null {
  if (!isMediaType(file.type)) return "Use a JPG, PNG, WebP or AVIF image.";
  if (file.size > MEDIA_MAX_BYTES) return `The image is ${(file.size / 1024 / 1024).toFixed(1)} MB: the limit is 5 MB. Export it smaller (WebP at 80% quality is usually plenty).`;
  if (file.size === 0) return "The file is empty.";
  return null;
}

export function formatBytes(n: number | null): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
