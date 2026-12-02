import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/public";
import { NERC } from "@/lib/content";
import { NercHero } from "@/app/_components/nerc/nerc-hero";
import { RequirementsStory } from "@/app/_components/nerc/requirements-story";
import { CapacityEnergy } from "@/app/_components/capacity-energy";
import { EraScene } from "@/app/_components/era/era-scene";
import { FestEraStory } from "@/app/_components/nerc/fest-era-story";
import { Footer } from "@/app/_components/footer";

/** Title and description from Page SEO in the admin; the copy in code is the fallback. */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/nerc-bal-007-1", { title: NERC.title, description: NERC.requirements.intro.replace(/ that account for:?$/, ".") });
}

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
