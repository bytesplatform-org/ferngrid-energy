import type { Metadata } from "next";
import { ABOUT } from "@/lib/content";
import { AboutHero } from "@/app/_components/about/about-hero";
import { ExpertiseStory } from "@/app/_components/about/expertise-story";
import { TrustStory } from "@/app/_components/about/trust-story";
import { Footer } from "@/app/_components/footer";

export const metadata: Metadata = {
  title: "About",
  description: `${ABOUT.expertise.paragraphs[0].split(". ")[0]}.`,
};

export default function AboutPage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <AboutHero />
        <ExpertiseStory />
        <TrustStory />
      </main>
      <Footer stackOver="[data-trust-inner]" />
    </>
  );
}
