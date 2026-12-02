/** The six core pages Page SEO covers (paths are fixed: they're the canonicals). */
export const SEO_PAGES = [
  { path: "/", label: "Home" },
  { path: "/about", label: "About" },
  { path: "/nerc-bal-007-1", label: "NERC BAL-007-1" },
  { path: "/fest", label: "FEST" },
  { path: "/faq", label: "FAQ" },
  { path: "/contact", label: "Contact" },
] as const;

export type SeoPath = (typeof SEO_PAGES)[number]["path"];
export const isSeoPath = (p: string): p is SeoPath => SEO_PAGES.some((x) => x.path === p);

export type PageSeoInput = { path: string; metaTitle: string; metaDescription: string; targetKeyword: string; ogImageUrl: string };

export const SEO_LIMITS = { metaTitle: 120, metaDescription: 320, targetKeyword: 120, ogImageUrl: 2000 } as const;
