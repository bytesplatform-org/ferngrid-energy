/**
 * Every editable section of the website, by admin page. Drives the editor tabs
 * and global search (which looks through the text under each section's paths).
 */
import type { ContentPageId } from "./site-content";
import type { Path } from "./utils";

export type Section = {
  id: string;
  label: string;
  /** Where it shows on the website. */
  where: string;
  /** Content the section edits (for search). */
  paths: Path[];
};

export const SECTIONS: Record<ContentPageId, Section[]> = {
  home: [
    { id: "hero", label: "Hero", where: "Top of the home page", paths: [["home", "hero"]] },
    { id: "intro", label: "Intro", where: "Home · the three stacked words right after the hero", paths: [["home", "triad"]] },
    {
      id: "software",
      label: "Software",
      where: "Home · Our Software, At a Glance and the capacity vs. energy story",
      paths: [
        ["home", "ourSoftware"],
        ["atAGlance"],
        ["nerc", "eraDifference"],
        ["nercFragments", "capacityLine"],
        ["nercFragments", "pointInTime"],
        ["nercFragments", "energyLine"],
        ["nercFragments", "everyHour"],
        ["fragments", "enoughEnergy"],
        ["hourlyCta"],
      ],
    },
    { id: "services", label: "Services", where: "Home · Our Services", paths: [["home", "ourServices"], ["fragments", "serviceSteps"]] },
    { id: "training", label: "Training", where: "Home · Training Services", paths: [["home", "trainingServices"], ["fragments", "trainingOfferings"]] },
    { id: "media", label: "Images & Video", where: "Home page media", paths: [] },
  ],
  about: [
    {
      id: "hero",
      label: "Hero",
      where: "About · the title, the founding sentence behind it, and the bottom bar",
      paths: [["about", "title"], ["about", "heading"], ["about", "hero"], ["aboutFragments", "founded"], ["aboutFragments", "year"]],
    },
    {
      id: "expertise",
      label: "Expertise",
      where: "About · Built on Power Systems Expertise (three steps)",
      paths: [["about", "expertise"], ["aboutFragments", "decade"], ["aboutFragments", "sectors"], ["aboutFragments", "combine"]],
    },
    { id: "trust", label: "Trust", where: "About · Engineering You Can Trust", paths: [["about", "trust"], ["aboutFragments", "verbs"]] },
    { id: "media", label: "Images", where: "About page media", paths: [] },
  ],
  nerc: [
    { id: "hero", label: "Hero", where: "NERC BAL-007-1 · the title, the requirement line and the bottom bar", paths: [["nerc", "title"], ["nerc", "heading"], ["nerc", "heroLabel"], ["nercFragments", "requireLine"], ["nercFragments", "requireUnderlines"], ["nercFragments", "asOf"]] },
    {
      id: "difference",
      label: "ERAs vs. Studies",
      where: "NERC BAL-007-1 · the question, the statement and the capacity vs. hourly chart",
      paths: [["nerc", "eraDifference"], ["fragments", "enoughEnergy"]],
    },
    {
      id: "requirements",
      label: "Requirements",
      where: "NERC BAL-007-1 · New BAL-007-1 Requirements and the four requirement drawings",
      paths: [["nerc", "requirements", "heading"], ["nerc", "requirements", "intro"], ["nerc", "requirements", "steps"], ["nerc", "requirements", "accountFor"], ["fragments", "eeaForecast"]],
    },
    {
      id: "scenarios",
      label: "Scenarios",
      where: "NERC BAL-007-1 · the Base Scenario and the four contingency scenarios",
      paths: [
        ["nerc", "requirements", "highlights"],
        ["nerc", "requirements", "scenariosIntro"],
        ["nerc", "requirements", "scenariosHighlights"],
        ["nerc", "requirements", "stressScenarios"],
        ["nercFragments", "baseScenario"],
        ["nercFragments", "expected"],
        ["nercFragments", "contingencies"],
      ],
    },
    {
      id: "festEra",
      label: "FEST & ERAs",
      where: "NERC BAL-007-1 · FernGrid Energy and Energy Reliability Assessments",
      paths: [["nerc", "festAndEra"], ["nercFragments", "festFactors"], ["nercFragments", "dispatches"], ["nercFragments", "emergencies"]],
    },
    { id: "media", label: "Images", where: "NERC BAL-007-1 page media", paths: [] },
  ],
  fest: [
    { id: "hero", label: "Hero", where: "FEST · top of the page", paths: [["festPage", "title"], ["festPage", "heading"], ["festPage", "acronym"], ["festPage", "pricingCta"]] },
    { id: "benefits", label: "Built for Near-Term ERAs", where: "FEST · after the hero", paths: [["festPage", "benefits"]] },
    { id: "scenarios", label: "Requirements & Scenarios", where: "FEST · requirement boxes around the Base Scenario", paths: [["festPage", "requirementsIntro"], ["festPage", "requirementBoxes"], ["festPage", "modelHeading"]] },
    { id: "model", label: "Data Model", where: "FEST · the FEST data model diagram", paths: [["festModel"]] },
    { id: "packages", label: "Packages", where: "FEST · Our Packages", paths: [["festPage", "packagesHeading"], ["festPage", "packages"]] },
    { id: "media", label: "Images", where: "FEST page media", paths: [] },
  ],
  faq: [
    { id: "questions", label: "Questions", where: "FAQ page", paths: [["faq"]] },
    { id: "media", label: "Images", where: "FAQ page media", paths: [] },
  ],
  contact: [
    { id: "intro", label: "Intro", where: "Contact · above the form", paths: [["contact", "title"], ["contact", "heading"], ["contact", "intro"], ["contact", "outro"]] },
    { id: "form", label: "Contact Form", where: "Contact · the enquiry form", paths: [["contact", "form"]] },
    { id: "media", label: "Images", where: "Contact page media", paths: [] },
  ],
  settings: [
    { id: "business", label: "Business Details", where: "Navigation, footer and contact links on every page", paths: [["site"]] },
    { id: "navigation", label: "Navigation", where: "The site menu", paths: [["nav"]] },
    { id: "footer", label: "Footer", where: "Closing section at the bottom of every page", paths: [["home", "closing"], ["home", "footer"]] },
    { id: "brand", label: "Logos & Sharing", where: "Logos and the link-preview image", paths: [] },
    { id: "account", label: "Admin Account", where: "Sign-in for this admin panel", paths: [] },
  ],
};

/** Media shown under each page's media tab. */
export const PAGE_MEDIA = {
  home: ["heroVideo", "heroPoster", "ourSoftware", "ourServices", "trainingServices"],
  about: ["aboutBanner", "aboutTrust"],
  nerc: ["nercHero", "nercSolar", "nercFalls"],
  fest: ["festHero"],
  faq: ["faqHero"],
  contact: ["contactBanner"],
  footer: ["closingPhoto"],
  brand: ["logoMark", "logoMarkPaper", "logoLockup", "ogImage"],
} as const;
