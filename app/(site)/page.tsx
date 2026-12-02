import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Hero } from "@/app/_components/hero/hero";
import { TriadIntro } from "@/app/_components/triad-intro";
import { OurSoftware } from "@/app/_components/our-software";
import { AtAGlance } from "@/app/_components/at-a-glance";
import { HourlyStory } from "@/app/_components/nerc/hourly-story";
import { ServicesTraining } from "@/app/_components/services-training";
import { Footer } from "@/app/_components/footer";

export const metadata: Metadata = pageMetadata("home");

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
