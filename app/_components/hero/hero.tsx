import { Fragment } from "react";
import Image from "next/image";
import { parseImageUrl } from "@/lib/articles/images";
import { getSiteContent } from "@/lib/site/content";
import poster from "@/public/hero/poster.jpg";
import { Block } from "../content/block";
import { HeroStage } from "./hero-stage";
import { HeroAnnotations, LlcRing } from "./hero-annotations";
import { MonoLink, PillLink, cx } from "../ui/primitives";

const POSTER_ALT =
  "Wind turbines along a snow-covered ridge under a heavy grey sky";

/** Server component: reads the page copy (cached) directly instead of useContent(). */
export async function Hero() {
  const { home, media } = await getSiteContent();
  const { hero } = home;
  const HEADING_WORDS = hero.heading.split(" ");
  /** The verbatim tagline, split into its two display lines of words. */
  const TAGLINE_WORDS = hero.tagline.split(" ");
  const TAGLINE = [TAGLINE_WORDS.slice(0, 4), TAGLINE_WORDS.slice(4)];
  // The poster can be replaced from the admin's media library (see content/media.ts).
  const replacement = media.heroPoster.replacement;
  const posterImg =
    replacement && /^https:\/\//.test(replacement)
      ? {
          src: parseImageUrl(replacement).src,
          alt: media.heroPoster.alt || POSTER_ALT,
          placeholder: "empty" as const,
        }
      : {
          src: poster,
          alt: media.heroPoster.alt || POSTER_ALT,
          placeholder: "blur" as const,
        };

  return (
    <HeroStage
      backdrop={
        <Image
          {...posterImg}
          alt={posterImg.alt}
          fill
          preload
          sizes="100vw"
          className="object-cover"
        />
      }
    >
      <p className="sr-only">
        Background video: a drone rises over a snowy ridge lined with wind
        turbines, then the view opens onto a cloud-filled valley crossed by a
        transmission line.
      </p>

      {/*
        Centre, three steps in the same spot: the FernGrid wordmark, the tagline,
        then the page's H1. With motion, only the wordmark shows at first;
        scrolling blurs each step out and the next one in word by word (see
        HeroStage). Without JS / under reduced motion all three are stacked.
      */}
      <div
        data-hero-text
        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-10 px-5 pt-16 text-center md:gap-14"
      >
        <div data-hero-wordmark className="relative">
          <HeroAnnotations />
          {/*
            Balanced lockup: a semibold FERNGRID over a light ENERGY, sized so both
            lines run the same width; LLC sits as a fern badge on a full-width rule.
          */}
          <div
            aria-hidden
            className="font-display inline-flex flex-col items-stretch uppercase"
          >
            <span
              data-wm-line
              className="block text-center text-[clamp(3rem,9.6vw,11rem)] leading-[0.86] font-semibold tracking-[0.06em]"
            >
              FernGrid
            </span>{" "}
            <span
              data-wm-line
              className="block text-center text-[clamp(4rem,12.8vw,14.7rem)] leading-[0.86] font-normal tracking-[0.04em]"
            >
              Energy
            </span>{" "}
            <span
              data-wm-llc
              className="mt-[clamp(0.75rem,1.6vw,1.75rem)] flex items-center gap-[clamp(0.75rem,1.4vw,1.5rem)]"
            >
              <span
                aria-hidden
                className="h-px flex-1 bg-gradient-to-r from-transparent to-paper/80"
              />
              <span className="relative">
                <LlcRing />
                <span className="relative block rounded-full bg-fern px-[1.1em] py-[0.5em] pl-[1.55em] font-mono text-[clamp(0.75rem,1vw,1.05rem)] font-medium tracking-[0.45em] text-carbon shadow-[0_8px_24px_-12px_rgb(0_0_0/0.6)]">
                  LLC
                </span>
              </span>
              <span
                aria-hidden
                className="h-px flex-1 bg-gradient-to-l from-transparent to-paper/80"
              />
            </span>
          </div>
        </div>

        <div
          data-hero-tagline
          className="motion-safe:[.js_&]:absolute motion-safe:[.js_&]:inset-0 motion-safe:[.js_&]:flex motion-safe:[.js_&]:items-center motion-safe:[.js_&]:justify-center motion-safe:[.js_&]:pt-16"
        >
          <Block
            path={["home", "hero", "tagline"]}
            attrs={{ "data-hero-word": "" }}
            className="font-display max-w-[18ch] px-5 text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.95] text-balance md:max-w-none motion-safe:[.js_&]:invisible motion-safe:[.js_&]:max-w-[16ch] motion-safe:[.js_&]:text-[clamp(3.25rem,8vw,9rem)] motion-safe:[.js_&]:leading-[0.92] motion-safe:[.js_&]:opacity-0"
          >
            <p className="font-display max-w-[18ch] px-5 text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.95] text-balance md:max-w-none motion-safe:[.js_&]:max-w-[16ch] motion-safe:[.js_&]:text-[clamp(3.25rem,8vw,9rem)] motion-safe:[.js_&]:leading-[0.92]">
              {TAGLINE.map((line, l) => (
                <Fragment key={l}>
                  {l > 0 && " "}
                  <span className="block">
                    {line.map((w, i) => (
                      <Fragment key={w}>
                        {i > 0 && " "}
                        <span
                          data-hero-word
                          className={cx(
                            "inline-block motion-safe:[.js_&]:invisible motion-safe:[.js_&]:opacity-0",
                            w === "Engineering" && "text-fern",
                          )}
                        >
                          {w}
                        </span>
                      </Fragment>
                    ))}
                  </span>
                </Fragment>
              ))}
            </p>
          </Block>
        </div>

        {/*
          Step 3: the page's H1 ("Main heading (H1)" in the admin). It is in the
          HTML from the start, so search engines read it even though it shows last.
        */}
        <div
          data-hero-heading
          className="motion-safe:[.js_&]:absolute motion-safe:[.js_&]:inset-0 motion-safe:[.js_&]:flex motion-safe:[.js_&]:items-center motion-safe:[.js_&]:justify-center motion-safe:[.js_&]:px-5 motion-safe:[.js_&]:pt-16"
        >
          <h1
            id="hero-title"
            className="font-display mx-auto max-w-[21ch] text-[clamp(2.25rem,4.4vw,6rem)] leading-[0.92] font-semibold tracking-[0.03em] text-balance uppercase"
          >
            {HEADING_WORDS.map((w, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span
                  data-hero-h1-word
                  className={cx(
                    "inline-block motion-safe:[.js_&]:invisible motion-safe:[.js_&]:opacity-0",
                    /BAL-?\s?007-1/i.test(w) && "text-fern",
                  )}
                >
                  {w}
                </span>
              </Fragment>
            ))}
          </h1>
        </div>
      </div>

      {/* Bottom bar */}
      <div
        data-hero-bar
        className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 px-5 pb-6 md:px-10 md:pb-10"
      >
        <div className="flex flex-col items-start gap-1 md:flex-row md:items-center md:gap-6">
          {/* Hidden on phones (client request); shown from md up. */}
          {hero.buttons.learn.visible && (
            <span data-hero-cta className="hidden md:inline-block">
              <PillLink
                href={hero.buttons.learn.href}
                tone="paper"
                icon="up-right"
              >
                <Block
                  path={["home", "hero", "buttons", "learn", "label"]}
                  as="span"
                >
                  {hero.buttons.learn.label}
                </Block>
              </PillLink>
            </span>
          )}
          {hero.buttons.explore.visible && (
            <span data-hero-cta className="inline-block">
              <MonoLink href={hero.buttons.explore.href} className="text-paper">
                <Block
                  path={["home", "hero", "buttons", "explore", "label"]}
                  as="span"
                >
                  {hero.buttons.explore.label}
                </Block>
              </MonoLink>
            </span>
          )}
        </div>
        {hero.buttons.contact.visible && (
          <span data-hero-cta className="inline-block">
            <PillLink
              href={hero.buttons.contact.href}
              tone="fern"
              icon="up-right"
            >
              <Block
                path={["home", "hero", "buttons", "contact", "label"]}
                as="span"
              >
                {hero.buttons.contact.label}
              </Block>
            </PillLink>
          </span>
        )}
      </div>
    </HeroStage>
  );
}
