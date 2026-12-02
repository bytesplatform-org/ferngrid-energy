/**
 * The editable shape of the website, seeded from `lib/content.ts` so the admin
 * always starts from exactly what the live site shows.
 *
 * Demo: edits are kept in the browser (see ./store.ts) and never reach the site.
 * With Supabase, `defaultContent()` becomes the seed for the content tables and
 * the site reads from there instead of `lib/content.ts`.
 */
import {
  ABOUT,
  ABOUT_FRAGMENTS,
  AT_A_GLANCE,
  CONTACT,
  FAQ,
  FEST_MODEL,
  FEST_PAGE,
  FRAGMENTS,
  HOME,
  HOURLY_CTA,
  NAV,
  NERC,
  NERC_FRAGMENTS,
  ROUTES,
  SITE,
} from "@/lib/content";

/** Strips `readonly` and literal types so the copy can be edited. */
export type Editable<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? Editable<U>[]
        : T extends object
          ? { -readonly [K in keyof T]: Editable<T[K]> }
          : T;

export type MediaKind = "image" | "video";

export type MediaItem = {
  kind: MediaKind;
  label: string;
  /** Where on the site it appears. */
  usage: string;
  src: string;
  alt: string;
  /** A media-library image (https URL, with a #WxH size fragment) used instead of `src`. */
  replacement?: string;
};

export const MEDIA_DEFAULTS = {
  heroVideo: { kind: "video", label: "Hero background video", usage: "Home · hero (loops behind the headline)", src: "/hero/hero.mp4", alt: "" },
  heroPoster: { kind: "image", label: "Hero poster image", usage: "Home · hero (shown before the video plays)", src: "/hero/poster.jpg", alt: "Wind turbines along a snow-covered ridge" },
  ourSoftware: { kind: "image", label: "Our Software image", usage: "Home · Our Software", src: "/images/our-software.webp", alt: "" },
  ourServices: { kind: "image", label: "Our Services image", usage: "Home · Our Services", src: "/images/our-services.webp", alt: "" },
  trainingServices: { kind: "image", label: "Training Services image", usage: "Home · Training Services", src: "/images/training-services.webp", alt: "" },
  aboutBanner: { kind: "image", label: "About banner", usage: "About · hero", src: "/images/home-banner.webp", alt: "" },
  aboutTrust: { kind: "image", label: "Engineering You Can Trust image", usage: "About · trust section", src: "/images/powerlines.webp", alt: "" },
  nercHero: { kind: "image", label: "NERC hero image", usage: "NERC BAL-007-1 · hero", src: "/images/fest-1.webp", alt: "" },
  nercSolar: { kind: "image", label: "FEST & ERAs image (solar)", usage: "NERC BAL-007-1 · FernGrid Energy and ERAs", src: "/images/fest-3.webp", alt: "" },
  nercFalls: { kind: "image", label: "FEST & ERAs image (falls)", usage: "NERC BAL-007-1 · FernGrid Energy and ERAs", src: "/images/fest-4.webp", alt: "" },
  festHero: { kind: "image", label: "FEST hero image", usage: "FEST · hero", src: "/images/fest-2.webp", alt: "" },
  faqHero: { kind: "image", label: "FAQ hero image", usage: "FAQ · hero", src: "/images/power-lines.webp", alt: "" },
  contactBanner: { kind: "image", label: "Contact banner", usage: "Contact · hero", src: "/images/home-banner.webp", alt: "" },
  closingPhoto: { kind: "image", label: "Footer photo", usage: "Every page · closing section above the footer", src: "/images/about-pylon.webp", alt: "" },
  logoMark: { kind: "image", label: "Logo mark", usage: "Navigation bar and section badges", src: "/images/logo-mark.png", alt: "FernGrid Energy" },
  logoMarkPaper: { kind: "image", label: "Logo mark (light)", usage: "Navigation bar on dark backgrounds", src: "/images/logo-mark-paper.png", alt: "FernGrid Energy" },
  logoLockup: { kind: "image", label: "Logo lockup", usage: "Brand asset", src: "/images/logo-lockup.png", alt: "FernGrid Energy" },
  ogImage: { kind: "image", label: "Social share image", usage: "Link previews (Open Graph / X)", src: "/images/og.jpg", alt: "Wind turbines along a snow-covered ridge" },
} satisfies Record<string, MediaItem>;

export type MediaKey = keyof typeof MEDIA_DEFAULTS;

/** A deep, mutable copy of a piece of site copy. */
const editable = <T,>(value: T) => structuredClone(value) as unknown as Editable<T>;

export function defaultContent() {
  return {
    site: editable(SITE),
    nav: editable(NAV),
    home: editable(HOME),
    hourlyCta: editable(HOURLY_CTA),
    atAGlance: editable(AT_A_GLANCE),
    fragments: editable(FRAGMENTS),
    nerc: editable(NERC),
    nercFragments: editable(NERC_FRAGMENTS),
    about: editable(ABOUT),
    aboutFragments: editable(ABOUT_FRAGMENTS),
    festPage: editable(FEST_PAGE),
    festModel: editable(FEST_MODEL),
    faq: editable(FAQ),
    contact: editable(CONTACT),
    media: structuredClone(MEDIA_DEFAULTS) as Record<MediaKey, MediaItem>,
  };
}

export type SiteContent = ReturnType<typeof defaultContent>;

/** The admin pages that edit the website, in sidebar order. */
export const CONTENT_PAGES = [
  { id: "home", label: "Home Page", href: "/admin/home", live: ROUTES.home },
  { id: "about", label: "About", href: "/admin/about", live: ROUTES.about },
  { id: "nerc", label: "NERC BAL-007-1", href: "/admin/nerc", live: ROUTES.nerc },
  { id: "fest", label: "FEST", href: "/admin/fest", live: ROUTES.fest },
  { id: "faq", label: "FAQ", href: "/admin/faq", live: ROUTES.faq },
  { id: "contact", label: "Contact", href: "/admin/contact", live: ROUTES.contact },
  { id: "settings", label: "Site Settings", href: "/admin/settings", live: ROUTES.home },
] as const satisfies readonly { id: string; label: string; href: string; live: string }[];

export type ContentPageId = (typeof CONTENT_PAGES)[number]["id"];

export function contentPage(id: ContentPageId) {
  return CONTENT_PAGES.find((p) => p.id === id)!;
}
