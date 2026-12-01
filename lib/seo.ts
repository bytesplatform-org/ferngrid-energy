import type { Metadata } from "next";
import { SITE } from "./content";

/**
 * Final keyword, meta title and meta description per page, verbatim from the
 * SEO document ("Fern Grid Energy SEO Basis", tab 2). Titles are complete as
 * written: they are not run through the layout's "%s | FernGrid Energy LLC"
 * template.
 */
export const SEO = {
  home: {
    keyword: "grid reliability software",
    title: "Grid Reliability Software for NERC BAL-007-1 | FernGrid",
    description:
      "Grid reliability software that tracks power plant fuel and warns of energy shortfalls, plus studies and training to help you meet NERC BAL-007-1.",
  },
  fest: {
    keyword: "fuel and energy security tool",
    title: "Fuel and Energy Security Tool (FEST) for Power Grids",
    description:
      "FEST tracks power plant fuel hour by hour, with deliveries and gas limits, to warn of energy shortfalls weeks ahead. Built for NERC BAL-007-1.",
  },
  nerc: {
    keyword: "NERC BAL-007-1",
    title: "NERC BAL-007-1: New Standard for Balancing Authorities",
    description:
      "NERC BAL-007-1 starts April 1, 2027. What the new standard asks of Balancing Authorities, and why fuel and energy now matter, not just capacity.",
  },
  about: {
    keyword: "About FernGrid Energy",
    title: "About FernGrid Energy | Power Grid Software & Engineering",
    description:
      "FernGrid Energy builds power grid software for fuel and energy security, backed by 10+ years with utilities, grid operators and NERC compliance.",
  },
  faq: {
    keyword: "frequently asked questions",
    title: "Frequently Asked Questions: NERC BAL-007-1 & FEST",
    description:
      "Answers on NERC BAL-007-1: when it takes effect, what it requires of Balancing Authorities, the penalties, and how FEST helps you comply.",
  },
  contact: {
    keyword: "Contact FernGrid Energy",
    title: "Contact FernGrid Energy | Software, Studies & Training",
    description:
      "Contact FernGrid Energy about FEST, NERC BAL-007-1 studies or power systems training, or request our free BAL-007-1 study questionnaire.",
  },
} as const;

export type SeoPage = keyof typeof SEO;

/**
 * The metadata a page exports. Open Graph is written out in full because a
 * page's `openGraph` replaces the layout's (metadata merges shallowly), and
 * without it every page would share the home page's social title.
 */
export function pageMetadata(page: SeoPage): Metadata {
  const { keyword, title, description } = SEO[page];
  return {
    title: { absolute: title },
    description,
    keywords: [keyword],
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title,
      description,
      images: [{ url: "/images/og.jpg", width: 1200, height: 630, alt: "Wind turbines along a snow-covered ridge" }],
    },
  };
}
