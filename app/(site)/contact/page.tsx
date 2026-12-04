import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { ContactHero } from "@/app/_components/contact/contact-hero";
import { ContactForm } from "@/app/_components/contact/contact-form";
import { Footer } from "@/app/_components/footer";
import { getContactForm } from "@/lib/forms/public";
import { extraFields, interestOptions } from "@/lib/forms/types";

export const metadata: Metadata = pageMetadata("contact");

/** Hero, the form (options and extra questions from the admin's Forms page), then the site footer. */
export default async function ContactPage() {
  const form = await getContactForm();
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <ContactHero />
        <ContactForm interests={interestOptions(form)} extras={extraFields(form)} signup={form.signup} />
      </main>
      <Footer stackOver="[data-cf-inner]" />
    </>
  );
}
