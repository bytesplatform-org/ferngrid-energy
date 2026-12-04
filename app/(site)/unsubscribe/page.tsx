import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE } from "@/lib/content";
import { emailFromToken } from "@/lib/marketing/server";
import { Footer } from "@/app/_components/footer";
import { UnsubscribeForm } from "./unsubscribe-form";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

/** Where the "Unsubscribe" link in every bulk email leads. */
export default function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  return (
    <>
      <main id="main" className="overflow-x-clip">
        <section className="surface-light min-h-[70svh] bg-paper px-6 pt-40 pb-24 md:px-12 md:pt-48">
          <div className="mx-auto max-w-2xl">
            <h1 className="font-condensed text-[clamp(2.6rem,6vw,5rem)] leading-[0.9] uppercase">Email preferences</h1>
            <span aria-hidden className="mt-6 mb-10 block h-[2px] w-20 bg-fern" />
            <Suspense fallback={<p className="text-carbon/60">Loading…</p>}>
              <Unsubscribe searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function Unsubscribe({ searchParams }: { searchParams: PageProps<"/unsubscribe">["searchParams"] }) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const email = emailFromToken(token);
  if (!email)
    return (
      <p className="text-lg leading-relaxed text-carbon/80">
        This unsubscribe link isn&apos;t valid. Please use the link from the email itself, or email us at{" "}
        <a href={`mailto:${SITE.email}`} className="font-medium underline decoration-fern decoration-2 underline-offset-4">
          {SITE.email}
        </a>{" "}
        and we&apos;ll take you off the list.
      </p>
    );
  return <UnsubscribeForm token={token} email={email} contact={SITE.email} />;
}
