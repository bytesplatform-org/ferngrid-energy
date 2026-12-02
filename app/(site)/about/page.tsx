import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/public";
import { ABOUT } from "@/lib/content";
import { AboutHero } from "@/app/_components/about/about-hero";
import { ExpertiseStory } from "@/app/_components/about/expertise-story";
import { TrustStory } from "@/app/_components/about/trust-story";
import { Footer } from "@/app/_components/footer";

/** Title and description from Page SEO in the admin; the copy in code is the fallback. */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/about", { title: "About", description: `${ABOUT.expertise.paragraphs[0].split(". ")[0]}.` });
}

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
