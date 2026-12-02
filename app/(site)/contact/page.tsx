import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { ContactHero } from "@/app/_components/contact/contact-hero";
import { ContactForm } from "@/app/_components/contact/contact-form";
import { Footer } from "@/app/_components/footer";

export const metadata: Metadata = pageMetadata("contact");

/** Hero, the form, then the site footer. */
export default function ContactPage() {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <ContactHero />
        <ContactForm />
      </main>
      <Footer stackOver="[data-cf-inner]" />
    </>
  );
}
