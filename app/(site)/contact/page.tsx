import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/public";
import { CONTACT } from "@/lib/content";
import { ContactHero } from "@/app/_components/contact/contact-hero";
import { ContactForm } from "@/app/_components/contact/contact-form";
import { Footer } from "@/app/_components/footer";

/** Title and description from Page SEO in the admin; the copy in code is the fallback. */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/contact", { title: "Contact", description: CONTACT.intro });
}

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
