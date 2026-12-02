import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { FaqHero } from "../_components/faq/faq-hero";
import { FaqList } from "../_components/faq/faq-list";
import { Footer } from "../_components/footer";

export const metadata: Metadata = pageMetadata("faq");

export default function FaqPage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <FaqHero />
        <FaqList />
      </main>
      <Footer />
    </>
  );
}
