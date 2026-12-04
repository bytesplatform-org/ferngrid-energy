import type { Metadata } from "next";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import { ROUTES, SITE } from "@/lib/content";
import { INDEXABLE } from "@/lib/seo";
import { getPublishedArticle, getRedirect, listPublishedArticles } from "@/lib/articles/public";
import { parseImageUrl, stripSize } from "@/lib/articles/images";
import { articleJsonLd, faqJsonLd, jsonLdString } from "@/lib/articles/jsonld";
import { SLUG_RE, readingMinutes } from "@/lib/articles/rules";
import { Markdown } from "@/app/_components/article/markdown";
import { Footer } from "@/app/_components/footer";
import { TransitionLink } from "@/app/_components/ui/transition-link";

/**
 * Published articles at /{slug}. Every article page is complete static HTML:
 * listed slugs are prerendered at build time, and an article published later
 * is generated on its first request (which waits for the full page) and then
 * served from the cache until the admin saves it again (updateTag).
 *
 * Fixed pages (/about, /faq …) are separate routes and always win over this one.
 */
export const ensureStatic = "navigation";

/** Cache Components needs at least one param; this one never matches an article and 404s. */
const PLACEHOLDER = "__no-articles__";

export async function generateStaticParams() {
  try {
    const articles = await listPublishedArticles();
    if (articles.length) return articles.map((a) => ({ slug: a.slug }));
  } catch (err) {
    // A database hiccup shouldn't fail the deploy: pages are generated on first visit instead.
    console.error("generateStaticParams: couldn't list articles, falling back to on-demand generation.", err);
  }
  return [{ slug: PLACEHOLDER }];
}

async function findArticle(slug: string) {
  if (!SLUG_RE.test(slug)) return null;
  return getPublishedArticle(slug);
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const a = await findArticle(slug);
  if (!a) return {};
  const title = a.metaTitle?.trim() || a.title;
  const description = a.metaDescription?.trim() || a.excerpt?.trim() || undefined;
  const cover = a.coverImageUrl ? parseImageUrl(a.coverImageUrl) : null;
  const images = cover
    ? [{ url: cover.src, alt: a.coverImageAlt ?? "", ...(cover.width && cover.height && { width: cover.width, height: cover.height }) }]
    : [{ url: "/images/og.jpg", width: 1200, height: 630, alt: "Wind turbines along a snow-covered ridge" }];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${a.slug}` },
    robots: INDEXABLE,
    authors: [{ name: a.authorName }],
    openGraph: {
      type: "article",
      siteName: SITE.name,
      url: `/${a.slug}`,
      title,
      description,
      publishedTime: a.publishedAt ?? undefined,
      modifiedTime: a.updatedAt,
      authors: [a.authorName],
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

const dateFmt = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default async function ArticlePage({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const article = await findArticle(slug);
  if (!article) {
    // An old slug of a renamed article → its new address (308).
    const to = SLUG_RE.test(slug) ? await getRedirect(`/${slug}`) : null;
    if (to) permanentRedirect(to);
    notFound();
  }

  const a = article;
  const cover = a.coverImageUrl ? parseImageUrl(a.coverImageUrl) : null;
  const published = a.publishedAt ? new Date(a.publishedAt) : null;
  const updated = new Date(a.updatedAt);
  const showUpdated = published && updated.getTime() - published.getTime() > 24 * 60 * 60 * 1000;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(articleJsonLd(a)) }} />
      {a.faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd(a.faq)) }} />}

      <main id="main" className="overflow-x-clip">
        <header className="surface-dark bg-carbon px-6 pt-36 pb-16 md:px-12 md:pt-44 md:pb-20">
          <div className="mx-auto max-w-4xl">
            <p className="text-label text-muted">
              <TransitionLink href={ROUTES.blog} className="text-fern underline-offset-4 hover:underline">
                Blog
              </TransitionLink>
              {published && (
                <>
                  {" · "}
                  <time dateTime={a.publishedAt!}>{dateFmt.format(published)}</time>
                </>
              )}
              {" · "}
              {readingMinutes(a.bodyMd)} min read
            </p>
            <h1 className="font-display mt-6 text-[clamp(2.25rem,5.5vw,4.5rem)] leading-[1.02] text-balance">{a.title}</h1>
            {a.excerpt && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-paper/75">{a.excerpt}</p>}
            <p className="text-label mt-8 text-muted">
              By {a.authorName}
              {showUpdated && (
                <>
                  {" · Updated "}
                  <time dateTime={a.updatedAt}>{dateFmt.format(updated)}</time>
                </>
              )}
            </p>
          </div>
        </header>

        <article className="surface-light bg-paper px-6 py-16 md:px-12 md:py-24">
          <div className="mx-auto max-w-[720px]">
            {cover && (
              <figure className="mb-12">
                {cover.width && cover.height ? (
                  <Image
                    src={cover.src}
                    alt={a.coverImageAlt ?? ""}
                    width={cover.width}
                    height={cover.height}
                    sizes="(min-width: 800px) 720px, 100vw"
                    priority
                    className="h-auto w-full rounded-xl"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- size unknown
                  <img src={stripSize(cover.src)} alt={a.coverImageAlt ?? ""} className="h-auto w-full rounded-xl" />
                )}
              </figure>
            )}

            <Markdown>{a.bodyMd}</Markdown>

            {a.faq.length > 0 && (
              <section aria-labelledby="article-faq" className="mt-20 border-t border-line pt-12">
                <h2 id="article-faq" className="font-display text-[clamp(1.75rem,3.5vw,2.5rem)] leading-tight">
                  Frequently asked questions
                </h2>
                <div className="mt-8 divide-y divide-line border-y border-line">
                  {a.faq.map((f) => (
                    <details key={f.q} className="group py-5">
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                        {f.q}
                        <span aria-hidden className="mt-1 text-fern-deep transition-transform group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <Markdown className="mt-4">{f.a}</Markdown>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>
        </article>
      </main>
      <Footer />
    </>
  );
}
