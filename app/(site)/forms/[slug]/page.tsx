import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SITE } from "@/lib/content";
import { INDEXABLE } from "@/lib/seo";
import { getPublishedForm, listPublishedForms } from "@/lib/forms/public";
import { CONTACT_FORM_ID } from "@/lib/forms/types";
import { PublicForm } from "@/app/_components/forms/public-form";
import { Footer } from "@/app/_components/footer";

/**
 * Forms built in the admin's Forms page, at /forms/{id}. Published forms are
 * prerendered; one published later is generated on its first visit, then
 * served from the cache until the admin saves it again (updateTag("forms")).
 * Whole pages are static, so an unknown address gets a real 404 status.
 */
export const ensureStatic = "navigation";

/** Cache Components needs at least one param; this one never matches a form and 404s. */
const PLACEHOLDER = "__no-forms__";

export async function generateStaticParams() {
  try {
    const forms = await listPublishedForms();
    if (forms.length) return forms.map((f) => ({ slug: f.id }));
  } catch (err) {
    console.error("generateStaticParams: couldn't list forms, falling back to on-demand generation.", err);
  }
  return [{ slug: PLACEHOLDER }];
}

async function findForm(slug: string) {
  if (slug === CONTACT_FORM_ID) return null; // the contact form lives at /contact
  return getPublishedForm(slug);
}

export async function generateMetadata({ params }: PageProps<"/forms/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const form = await findForm(slug);
  if (!form) return {};
  const title = form.heading || form.name;
  const description = form.intro.slice(0, 160) || undefined;
  return {
    title,
    description,
    alternates: { canonical: `/forms/${form.id}` },
    robots: INDEXABLE,
    openGraph: { siteName: SITE.name, url: `/forms/${form.id}`, title, description },
  };
}

export default async function FormPage({ params }: PageProps<"/forms/[slug]">) {
  const { slug } = await params;
  const form = await findForm(slug);
  if (!form) notFound();

  return (
    <>
      <main id="main" className="overflow-x-clip">
        <header className="surface-dark bg-carbon px-6 pt-36 pb-16 md:px-12 md:pt-44 md:pb-20">
          <div className="mx-auto max-w-4xl">
            <p className="text-label text-muted">{SITE.shortName}</p>
            <h1 className="font-condensed mt-6 text-[clamp(2.6rem,6vw,5.5rem)] leading-[0.9] uppercase text-balance">{form.heading || form.name}</h1>
            <span aria-hidden className="mt-6 block h-[2px] w-20 bg-fern" />
            {form.intro && <p className="mt-6 max-w-2xl text-lg leading-relaxed whitespace-pre-line text-paper/75">{form.intro}</p>}
          </div>
        </header>
        <section className="surface-light bg-paper px-5 py-16 md:px-10 md:py-24">
          <div className="mx-auto max-w-4xl">
            <PublicForm form={{ id: form.id, fields: form.fields, submitLabel: form.submitLabel, successMessage: form.successMessage, signup: form.signup }} email={SITE.email} />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
