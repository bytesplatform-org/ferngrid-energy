import type { Metadata } from "next";
import { BLOG, ROUTES } from "@/lib/content";
import { listPublishedArticles } from "@/lib/articles/public";
import { blogJsonLd, jsonLdString } from "@/lib/articles/jsonld";
import { SEO, pageMetadata } from "@/lib/seo";
import {
  ArticleCard,
  FeaturedArticle,
} from "@/app/_components/blog/article-cards";
import { BlogHero } from "@/app/_components/blog/blog-hero";
import { ArcSurface } from "@/app/_components/motion/arc-surface";
import { Footer } from "@/app/_components/footer";
import { FadeUp } from "@/app/_components/motion/reveal";
import { PillLink, SectionLabel } from "@/app/_components/ui/primitives";

export const metadata: Metadata = pageMetadata("blog");

/**
 * The blog: every published article, newest first, each linking to its page at
 * /{slug}. The newest gets the large slot; the rest fill the grid. The list is
 * in the page's HTML and is cached until an article is saved in the admin (the
 * "articles" cache tag), like the article pages and the sitemap.
 */
export default async function BlogPage() {
  const articles = await listPublishedArticles();
  const [featured, ...rest] = articles;

  return (
    <>
      {articles.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdString(
              blogJsonLd(
                {
                  path: ROUTES.blog,
                  name: BLOG.title,
                  description: SEO.blog.description,
                },
                articles,
              ),
            ),
          }}
        />
      )}

      <main id="main" className="overflow-x-clip">
        <BlogHero
          word={BLOG.label}
          title={BLOG.title}
          count={articles.length}
        />

        {/* Rises over the hero with the curved top, like the other pages' second sections. */}
        <div className="surface-light arc-next relative z-10">
          <ArcSurface tone="paper" parallax="[data-bh-inner]" />
          <div className="px-5 md:px-10">
            <p className="font-display mx-auto max-w-[88rem] text-[clamp(1.5rem,2.6vw,2.25rem)] leading-[1.2] text-balance">
              <span className="block max-w-[30ch]">{BLOG.intro}</span>
            </p>
          </div>
          {featured ? (
            <>
              <section
                aria-label="Latest article"
                className="px-5 pt-14 md:px-10 md:pt-20"
              >
                <FadeUp className="mx-auto max-w-[88rem]">
                  <SectionLabel index="01" className="mb-8 md:mb-10">
                    Latest
                  </SectionLabel>
                  <FeaturedArticle article={featured} />
                </FadeUp>
              </section>

              <section
                aria-labelledby="all-articles"
                className="px-5 py-16 md:px-10 md:py-24"
              >
                <div className="mx-auto max-w-[88rem]">
                  <div className="border-t border-line pt-10 md:pt-14">
                    <SectionLabel index="02">
                      <span id="all-articles">More articles</span>
                    </SectionLabel>
                  </div>
                  {rest.length > 0 ? (
                    <FadeUp className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 md:mt-12 lg:grid-cols-3 lg:gap-x-10 lg:gap-y-20">
                      {rest.map((a) => (
                        <ArticleCard key={a.slug} article={a} />
                      ))}
                    </FadeUp>
                  ) : (
                    <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted">
                      {BLOG.moreSoon}
                    </p>
                  )}
                </div>
              </section>
            </>
          ) : (
            <section className="px-5 py-20 md:px-10 md:py-32">
              <div className="mx-auto max-w-[88rem]">
                <h2 className="font-display text-[clamp(2rem,4vw,3.25rem)] leading-tight">
                  {BLOG.empty.title}
                </h2>
                <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
                  {BLOG.empty.body}
                </p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <PillLink href={ROUTES.nerc} tone="carbon" icon="right">
                    Learn BAL-007-1
                  </PillLink>
                  <PillLink href={ROUTES.fest} tone="ghost" icon="right">
                    Explore FEST
                  </PillLink>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
