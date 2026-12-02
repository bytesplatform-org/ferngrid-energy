import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/public";
import { HOME, SITE } from "@/lib/content";
import { Hero } from "@/app/_components/hero/hero";
import { TriadIntro } from "@/app/_components/triad-intro";
import { OurSoftware } from "@/app/_components/our-software";
import { AtAGlance } from "@/app/_components/at-a-glance";
import { HourlyStory } from "@/app/_components/nerc/hourly-story";
import { ServicesTraining } from "@/app/_components/services-training";
import { Footer } from "@/app/_components/footer";

/** Title and description from Page SEO in the admin; the copy in code is the fallback. */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/", { title: `Home | ${SITE.name}`, absoluteTitle: true, description: `${HOME.ourSoftware.body.split(". ")[0]}.` });
}

export default function HomePage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <Hero />
        <TriadIntro />
        <OurSoftware />
        <AtAGlance />
        <HourlyStory />
        <ServicesTraining />
      </main>
      <Footer stackOver="[data-svc-inner]" />
    </>
  );
}
