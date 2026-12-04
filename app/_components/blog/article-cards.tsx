import Image from "next/image";
import { parseImageUrl, stripSize } from "@/lib/articles/images";
import type { ArticleSummary } from "@/lib/articles/public";
import { ArrowRight, cx } from "../ui/primitives";
import { TransitionLink } from "../ui/transition-link";
import logoMarkPaper from "@/public/images/logo-mark-paper.png";

const dateFmt = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** "December 1, 2026 · 4 min read" (the date is left out for an article that has none). */
function Meta({ article: a, className }: { article: ArticleSummary; className?: string }) {
  return (
    <p className={cx("text-label text-muted", className)}>
      {a.publishedAt && (
        <>
          <time dateTime={a.publishedAt}>{dateFmt.format(new Date(a.publishedAt))}</time>
          {" · "}
        </>
      )}
      {a.readingMinutes} min read
    </p>
  );
}

/**
 * The cover, cropped to fill its frame. A cover with a known size (set by the
 * media picker) goes through next/image; any other address is a plain <img>.
 * An article with no cover gets a grid panel with the logo mark instead.
 */
function Cover({ article: a, sizes, priority = false }: { article: ArticleSummary; sizes: string; priority?: boolean }) {
  const cover = a.coverImageUrl ? parseImageUrl(a.coverImageUrl) : null;
  const zoom = "transition-transform duration-700 ease-out-expo group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100";

  if (!cover) {
    return (
      <div
        aria-hidden
        className="absolute inset-0 grid place-items-center bg-carbon [background-image:linear-gradient(rgb(135_169_107/0.14)_1px,transparent_1px),linear-gradient(90deg,rgb(135_169_107/0.14)_1px,transparent_1px)] [background-size:2.5rem_2.5rem] [background-position:center]"
      >
        <Image src={logoMarkPaper} alt="" sizes="96px" className={cx("w-16 opacity-70 md:w-20", zoom)} />
      </div>
    );
  }
  if (cover.width && cover.height) {
    return <Image src={cover.src} alt={a.coverImageAlt ?? ""} fill sizes={sizes} preload={priority} className={cx("object-cover", zoom)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- size unknown
    <img
      src={stripSize(cover.src)}
      alt={a.coverImageAlt ?? ""}
      loading={priority ? "eager" : "lazy"}
      className={cx("absolute inset-0 size-full object-cover", zoom)}
    />
  );
}

/** "Read article →": part of the card's single link, so it is decorative text, not a second link. */
function ReadMore({ className }: { className?: string }) {
  return (
    <span className={cx("text-label-md inline-flex items-center gap-2 text-fern-deep", className)}>
      Read article
      <ArrowRight className="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
    </span>
  );
}

/** The newest article, in a large two-column slot. The whole block is one link. */
export function FeaturedArticle({ article: a }: { article: ArticleSummary }) {
  return (
    <article>
      <TransitionLink href={`/${a.slug}`} className="group grid gap-8 rounded-xl lg:grid-cols-12 lg:items-center lg:gap-14">
        <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-paper-warm lg:col-span-7">
          <Cover article={a} sizes="(min-width: 1024px) 58vw, 100vw" priority />
        </div>
        <div className="lg:col-span-5">
          <Meta article={a} />
          <h2 className="font-display mt-5 text-[clamp(2rem,3.6vw,3.25rem)] leading-[1.04] text-balance">{a.title}</h2>
          {a.excerpt && <p className="mt-5 line-clamp-4 max-w-xl text-lg leading-relaxed text-muted">{a.excerpt}</p>}
          <ReadMore className="mt-8" />
        </div>
      </TransitionLink>
    </article>
  );
}

/** One article in the grid. The whole card is one link. */
export function ArticleCard({ article: a }: { article: ArticleSummary }) {
  return (
    <article className="h-full" data-stagger>
      <TransitionLink href={`/${a.slug}`} className="group flex h-full flex-col rounded-xl">
        <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-paper-warm">
          <Cover article={a} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 46vw, 100vw" />
        </div>
        <Meta article={a} className="mt-5" />
        <h3 className="font-display mt-3 line-clamp-3 text-[1.625rem] leading-[1.12] text-balance">{a.title}</h3>
        {a.excerpt && <p className="mt-3 line-clamp-3 leading-relaxed text-muted">{a.excerpt}</p>}
        <ReadMore className="mt-auto pt-6" />
      </TransitionLink>
    </article>
  );
}
