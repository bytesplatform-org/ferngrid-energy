"use client";
import type { StaticImageData } from "next/image";
import type { MediaKey } from "@/lib/admin/site-content";
import { parseImageUrl } from "@/lib/articles/images";
import { useContent } from "./content-provider";

export type MediaImage = {
  src: StaticImageData | string;
  alt: string;
  /** Blur-up only for the bundled image (a library image has no blur data). */
  placeholder: "blur" | "empty";
};

/**
 * An image the admin can replace (Media cards in the page editors). Returns the
 * bundled image, or the media-library image chosen in the admin, plus its alt
 * text. For `fill` images: `<Image {...img} fill sizes="…" />` (a library image
 * has no intrinsic size here). `alt` is the section's own alt text, used when
 * the admin's is empty.
 */
export function useMediaImage(key: MediaKey, fallback: StaticImageData, alt?: string): MediaImage {
  const item = useContent().media[key];
  const replacement = item?.replacement;
  const text = item?.alt || alt || "";
  if (replacement && /^https:\/\//.test(replacement)) {
    return { src: parseImageUrl(replacement).src, alt: text, placeholder: "empty" };
  }
  return { src: fallback, alt: text, placeholder: "blur" };
}
