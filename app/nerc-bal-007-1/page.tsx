import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { NercHero } from "../_components/nerc/nerc-hero";
import { RequirementsStory } from "../_components/nerc/requirements-story";
import { CapacityEnergy } from "../_components/capacity-energy";
import { EraScene } from "../_components/era/era-scene";
import { FestEraStory } from "../_components/nerc/fest-era-story";
import { Footer } from "../_components/footer";

export const metadata: Metadata = pageMetadata("nerc");

export default function NercPage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <NercHero />
        <CapacityEnergy />
        <EraScene />
        <RequirementsStory />
        <FestEraStory />
      </main>
      <Footer stackOver="[data-fe-inner]" />
    </>
  );
}
