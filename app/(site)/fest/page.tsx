import type { Metadata } from "next";
import { FEST_PAGE, NERC } from "@/lib/content";
import { FestHero } from "@/app/_components/fest/fest-hero";
import { BenefitsStory } from "@/app/_components/fest/benefits-story";
import { ScenariosStory } from "@/app/_components/fest/scenarios-story";
import { ModelSection } from "@/app/_components/fest/model-section";
import { PackagesStory } from "@/app/_components/fest/packages-story";
import { Footer } from "@/app/_components/footer";

export const metadata: Metadata = {
  title: FEST_PAGE.acronym,
  description: `${FEST_PAGE.title} (${FEST_PAGE.acronym}). ${NERC.festAndEra.body.split(". ")[0]}.`,
};

export default function FestPage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <FestHero />
        <BenefitsStory />
        <ScenariosStory />
        <ModelSection />
        <PackagesStory />
      </main>
      <Footer stackOver="[data-pk-inner]" hideExplore />
    </>
  );
}
