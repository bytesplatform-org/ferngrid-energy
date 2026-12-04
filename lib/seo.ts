import type { Metadata } from "next";
import { ROUTES, SITE } from "./content";

/**
 * Search metadata for every page: title, description, canonical and keywords.
 * Titles are complete as written, so they bypass the layout's "%s | Site" template.
 */

type PageSeo = {
  path: string;
  title: string;
  description: string;
  /** Main keyword first, then the supporting ones. */
  keywords: readonly string[];
};

export const SEO = {
  home: {
    path: ROUTES.home,
    title: "BAL-007-1 Compliance Software & Near-Term ERA Studies",
    description:
      "Software and studies that help Balancing Authorities meet NERC BAL-007-1 and run Near-Term Energy Reliability Assessments before April 2027.",
    keywords: [
      "BAL-007-1 compliance solutions",
      "Balancing Authority compliance",
      "Balancing Authority compliance solutions",
      "BAL-007-1 compliance software",
      "Near-Term Energy Reliability Assessments",
      "NERC BAL-007-1",
    ],
  },
  nerc: {
    path: ROUTES.nerc,
    title: "NERC BAL-007-1: Near-Term Energy Reliability Assessments",
    description:
      "BAL-007-1 explained for Balancing Authorities: Near-Term ERAs, scenarios, Operating Plans, RC review and the April 1, 2027 start date.",
    keywords: [
      "BAL-007-1",
      "BAL-007-1 compliance",
      "Near-Term Energy Reliability Assessments",
      "BAL-007-1 requirements",
      "Balancing Authority compliance",
      "Operating Plans",
      "Reliability Coordinator",
      "NERC reliability standards",
    ],
  },
  fest: {
    path: ROUTES.fest,
    title: "Near-Term Energy Reliability Assessment Software | FEST",
    description:
      "FEST (Fuel and Energy Security Tool) runs Near-Term ERAs hour by hour, with fuel, gas limits and transfers, for NERC BAL-007-1 compliance.",
    keywords: [
      "Near-Term Energy Reliability Assessment software",
      "BAL-007-1 compliance software",
      "BAL-007-1 energy reliability assessment software",
      "NERC energy reliability assessment tools",
      "energy reliability assessment automation",
      "Balancing Authority energy planning software",
      "NERC compliance software for Balancing Authorities",
      "Fuel and Energy Security Tool",
    ],
  },
  faq: {
    path: ROUTES.faq,
    title: "BAL-007-1 and Near-Term ERA: Frequently Asked Questions",
    description:
      "Common questions on NERC BAL-007-1: who must comply, when it takes effect, what a Near-Term ERA covers, and the penalties.",
    keywords: [
      "BAL-007-1 frequently asked questions",
      "BAL-007-1 effective date",
      "BAL-007-1 requirements",
      "Near-Term ERA",
      "Balancing Authority",
      "BAL-007-1 penalties",
      "FEST",
    ],
  },
  blog: {
    path: ROUTES.blog,
    title: "BAL-007-1 Blog: Energy Reliability Insights | FernGrid",
    description:
      "Articles on NERC BAL-007-1, Near-Term Energy Reliability Assessments and fuel security for Balancing Authorities, from the FernGrid Energy team.",
    keywords: [
      "BAL-007-1 blog",
      "NERC BAL-007-1",
      "Near-Term Energy Reliability Assessments",
      "Balancing Authority compliance",
      "fuel and energy security",
    ],
  },
  about: {
    path: ROUTES.about,
    title: "About FernGrid Energy | BAL-007-1 Software & Consulting",
    description:
      "FernGrid Energy builds software and runs studies for NERC BAL-007-1, backed by 10+ years with utilities, grid operators and NERC compliance.",
    keywords: [
      "FernGrid Energy",
      "NERC compliance",
      "power systems engineering experience",
      "utilities",
      "grid operators",
      "Balancing Authorities",
    ],
  },
  contact: {
    path: ROUTES.contact,
    title: "Contact FernGrid | BAL-007-1 Demo & Consultation",
    description:
      "Book a FEST demo or Near-Term ERA consultation, or get our free BAL-007-1 study questionnaire. For Balancing Authorities in the US and Canada.",
    keywords: [
      "Contact FernGrid Energy",
      "FEST demo",
      "Near-Term ERA consultation",
      "BAL-007-1 study questionnaire",
      "power systems training",
    ],
  },
} as const satisfies Record<string, PageSeo>;

const OG_IMAGE = {
  url: "/images/og.jpg",
  width: 1200,
  height: 630,
  alt: "Wind turbines along a snow-covered ridge",
};

/** Explicit `<meta name="robots" content="index, follow">` for public pages. */
export const INDEXABLE = { index: true, follow: true } as const;

/**
 * Full metadata for one page. Open Graph and Twitter are repeated here in full
 * because Next replaces those objects per segment rather than merging them.
 */
export function pageMetadata(page: keyof typeof SEO): Metadata {
  const { path, title, description, keywords } = SEO[page];
  // The home page's canonical carries the trailing slash; the others do not.
  const url = `${SITE.url}${path}`;

  return {
    title: { absolute: title },
    description,
    keywords: [...keywords],
    alternates: { canonical: url },
    robots: INDEXABLE,
    openGraph: {
      type: "website",
      siteName: SITE.name,
      url,
      title,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE.url],
    },
  };
}
