import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { FestHero } from "../_components/fest/fest-hero";
import { BenefitsStory } from "../_components/fest/benefits-story";
import { ScenariosStory } from "../_components/fest/scenarios-story";
import { ModelSection } from "../_components/fest/model-section";
import { PackagesStory } from "../_components/fest/packages-story";
import { Footer } from "../_components/footer";

export const metadata: Metadata = pageMetadata("fest");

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
