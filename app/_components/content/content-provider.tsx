"use client";
import { createContext, use, type ReactNode } from "react";
import { defaultContent, type SiteContent } from "@/lib/admin/site-content";
import type { BlockStyle } from "@/lib/site/style";

type Value = { content: SiteContent; styles: Record<string, BlockStyle> };

const Ctx = createContext<Value | null>(null);
let fallback: Value | null = null;

/**
 * The page copy and block styles for every website component, loaded once on
 * the server (cached, see lib/site/content.ts) in the site layout.
 */
export function ContentProvider({ content, styles, children }: Value & { children: ReactNode }) {
  return <Ctx value={{ content, styles }}>{children}</Ctx>;
}

function useValue(): Value {
  const v = use(Ctx);
  if (v) return v;
  // Outside the provider (shouldn't happen on the site): the built-in copy.
  fallback ??= { content: defaultContent(), styles: {} };
  return fallback;
}

/** The site's copy (lib/content.ts with the admin's saved changes). */
export function useContent(): SiteContent {
  return useValue().content;
}

/** The design override for one field ("about.hero.statement"), if any. */
export function useBlockStyle(key: string): BlockStyle | undefined {
  return useValue().styles[key];
}
