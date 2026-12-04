"use client";

import Image from "next/image";
import { useRef } from "react";
import { useContent } from "../content/content-provider";
import { gsap, useGSAP, MQ } from "../motion/gsap";
import { introPending, onIntro } from "../motion/intro";
import solarImg from "@/public/images/fest-3.webp";

const DRIFT = 22;

/**
 * Blog hero, built like the other pages' heroes: a full-screen greyscale photo
 * with a huge "BLOG", the page's full title under it, and the bottom bar.
 * - Entrance (on the loader's reveal): the photo settles, letters rise in 3D.
 * - Scroll (not pinned): the photo eases in, the title lifts and fades.
 * - Pointer: the photo drifts against the cursor.
 */
export function BlogHero({ word, title, count }: { word: string; title: string; count: number }) {
  const { site: SITE } = useContent();
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = ref.current!;
      const mm = gsap.matchMedia();

      mm.add(MQ.motion, () => {
        const entrance = (tl: gsap.core.Timeline, at0: number) =>
          tl
            .fromTo("[data-bh-img]", { scale: 1.3 }, { scale: 1, duration: 1.9, ease: "expo.out" }, at0)
            .fromTo(
              "[data-bh-letter]",
              { yPercent: 110, rotateX: -70, autoAlpha: 0 },
              { yPercent: 0, rotateX: 0, autoAlpha: 1, duration: 1.2, stagger: 0.05, ease: "expo.out" },
              at0 + 0.35,
            )
            .fromTo(
              "[data-bh-meta]",
              { autoAlpha: 0, y: 16 },
              { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "expo.out" },
              at0 + 0.9,
            );
        let unregister: (() => void) | undefined;
        if (introPending()) unregister = onIntro((tl) => entrance(tl, 0.5));
        else entrance(gsap.timeline({ delay: 0.1 }), 0);

        gsap
          .timeline({
            defaults: { ease: "none" },
            scrollTrigger: { trigger: section, start: "top top", end: "bottom top", scrub: 0.6 },
          })
          .to("[data-bh-img]", { scale: 1.15, duration: 1 }, 0)
          .to("[data-bh-shade]", { opacity: 0.6, duration: 1 }, 0)
          .to("[data-bh-title]", { yPercent: -30, autoAlpha: 0, duration: 0.8 }, 0)
          .to("[data-bh-bar]", { autoAlpha: 0, duration: 0.3 }, 0);

        return () => unregister?.();
      });

      mm.add(`${MQ.motion} and (hover: hover) and (pointer: fine)`, () => {
        const ease = { duration: 1.4, ease: "power3.out" };
        const ix = gsap.quickTo("[data-bh-drift]", "x", ease);
        const iy = gsap.quickTo("[data-bh-drift]", "y", ease);
        const onMove = (e: PointerEvent) => {
          if (section.getBoundingClientRect().bottom <= 0) return;
          ix(-(e.clientX / window.innerWidth - 0.5) * 2 * DRIFT);
          iy(-(e.clientY / window.innerHeight - 0.5) * 2 * DRIFT);
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        return () => window.removeEventListener("pointermove", onMove);
      });
    },
    { scope: ref },
  );

  return (
    <section
      ref={ref}
      aria-labelledby="blog-title"
      className="surface-dark relative z-0 h-[calc(100svh+var(--arc-depth))] min-h-[calc(600px+var(--arc-depth))] overflow-hidden bg-carbon-deep"
    >
      {/* Inner wrapper: the next section's parallax moves this. */}
      <div data-bh-inner className="absolute inset-0">
        <div data-bh-drift className="absolute -inset-[4%] will-change-transform">
          <div data-bh-img className="absolute inset-0">
            <Image
              src={solarImg}
              alt="Rows of solar panels on a snow-covered hillside below a wind turbine"
              placeholder="blur"
              fill
              preload
              sizes="100vw"
              className="photo object-cover object-[50%_45%]"
            />
          </div>
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background:radial-gradient(110%_80%_at_50%_45%,rgb(18_22_10/0.35)_30%,rgb(18_22_10/0.75)_100%),linear-gradient(to_bottom,rgb(18_22_10/0.75)_0%,rgb(18_22_10/0.25)_30%,rgb(18_22_10/0.45)_65%,rgb(18_22_10/0.85)_100%)]"
        />
        <div data-bh-shade aria-hidden className="pointer-events-none absolute inset-0 bg-carbon-deep opacity-0" />

        <div className="absolute inset-x-0 top-0 h-svh min-h-[600px]">
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 [perspective:900px]">
            <h1 id="blog-title" data-bh-title className="text-center text-paper will-change-transform">
              <span className="font-condensed block text-[clamp(5.5rem,24vw,22rem)] leading-[0.85] whitespace-nowrap uppercase">
                {word.split("").map((c, i) => (
                  <span key={i} data-bh-letter className="inline-block">
                    {c}
                  </span>
                ))}
              </span>
              <span className="sr-only">: </span>
              <span data-bh-meta className="text-label-md mt-6 block text-paper/80 md:mt-8">
                {title}
              </span>
            </h1>
          </div>

          {/* Bottom bar */}
          <div data-bh-bar className="absolute inset-x-0 bottom-0 flex items-center gap-4 px-5 pb-6 md:gap-8 md:px-10 md:pb-10">
            <p data-bh-meta className="text-label text-paper/70">
              {SITE.name}
            </p>
            <span data-bh-meta aria-hidden className="h-px flex-1 bg-paper/30" />
            <p data-bh-meta className="text-label text-paper/70">
              {count > 0 ? (
                <>
                  <span className="text-fern">{count}</span> {count === 1 ? "article" : "articles"}
                </>
              ) : (
                "Articles coming soon"
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
