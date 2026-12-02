/**
 * Starting page_seo rows for the six core pages, from the admin panel brief
 * (proposed to the client, pending approval). Seeded by
 * scripts/generate-seed.mjs; after that the admin panel owns the values.
 * No path aliases, so Node can run it directly.
 */
export const PAGE_SEO_SEED = [
  {
    path: "/",
    metaTitle: "BAL-007-1 Compliance Software & Near-Term ERA Studies",
    metaDescription:
      "Software and studies that help Balancing Authorities meet NERC BAL-007-1 and run Near-Term Energy Reliability Assessments before April 2027.",
    targetKeyword: "BAL-007-1 compliance solutions",
  },
  {
    path: "/nerc-bal-007-1",
    metaTitle: "NERC BAL-007-1: Near-Term Energy Reliability Assessments",
    metaDescription:
      "BAL-007-1 explained for Balancing Authorities: Near-Term ERAs, scenarios, Operating Plans, RC review and the April 1, 2027 start date.",
    targetKeyword: "BAL-007-1",
  },
  {
    path: "/fest",
    metaTitle: "Near-Term Energy Reliability Assessment Software | FEST",
    metaDescription:
      "FEST (Fuel and Energy Security Tool) runs Near-Term ERAs hour by hour, with fuel, gas limits and transfers, for NERC BAL-007-1 compliance.",
    targetKeyword: "Near-Term Energy Reliability Assessment software",
  },
  {
    path: "/faq",
    metaTitle: "BAL-007-1 and Near-Term ERA: Frequently Asked Questions",
    metaDescription:
      "Common questions on NERC BAL-007-1: who must comply, when it takes effect, what a Near-Term ERA covers, and the penalties.",
    targetKeyword: "BAL-007-1 frequently asked questions",
  },
  {
    path: "/about",
    metaTitle: "About FernGrid Energy | BAL-007-1 Software & Consulting",
    metaDescription:
      "FernGrid Energy builds software and runs studies for NERC BAL-007-1, backed by 10+ years with utilities, grid operators and NERC compliance.",
    targetKeyword: "FernGrid Energy",
  },
  {
    path: "/contact",
    metaTitle: "Contact FernGrid | BAL-007-1 Demo & Consultation",
    metaDescription:
      "Book a FEST demo or Near-Term ERA consultation, or get our free BAL-007-1 study questionnaire. For Balancing Authorities in the US and Canada.",
    targetKeyword: "Contact FernGrid Energy",
  },
] as const;
