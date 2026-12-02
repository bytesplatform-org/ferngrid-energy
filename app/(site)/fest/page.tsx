import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { FestHero } from "@/app/_components/fest/fest-hero";
import { BenefitsStory } from "@/app/_components/fest/benefits-story";
import { ScenariosStory } from "@/app/_components/fest/scenarios-story";
import { ModelSection } from "@/app/_components/fest/model-section";
import { PackagesStory } from "@/app/_components/fest/packages-story";
import { Footer } from "@/app/_components/footer";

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
