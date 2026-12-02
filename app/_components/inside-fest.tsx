"use client";

import { Block } from "./content/block";
import { useContent } from "./content/content-provider";
import { ArcSurface } from "./motion/arc-surface";
import { FadeUp, SplitReveal } from "./motion/reveal";
import { FestModel } from "./fest-model";

/**
 * Inside FEST — the FEST data model, rebuilt from the client's "Simple Model.png".
 * Not on the homepage: reserved for the FEST page (/fest) when it's built.
 */
export function InsideFest() {
  const { fragments: FRAGMENTS, nerc: NERC } = useContent();
  return (
    <section
      id="inside-fest"
      aria-labelledby="inside-fest-title"
      className="surface-light arc-next arc-prev relative z-10 px-5 md:px-10"
    >
      {/* No parallax: the ERA scene above is pinned. */}
      <ArcSurface tone="paper" />
      <div className="mx-auto max-w-[1400px]">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <Block
            path={["fragments", "festName"]}
            as="h2"
            attrs={{ id: "inside-fest-title" }}
            className="font-condensed text-condensed-xl uppercase lg:col-span-7"
          >
            <SplitReveal
              as="h2"
              id="inside-fest-title"
              className="font-condensed text-condensed-xl uppercase lg:col-span-7"
            >
              {FRAGMENTS.festName}
            </SplitReveal>
          </Block>
          <FadeUp className="lg:col-span-5">
            <Block
              path={["nerc", "festAndEra", "body"]}
              className="text-base leading-relaxed text-muted md:text-lg"
            >
              <p className="text-base leading-relaxed text-muted md:text-lg">
                {NERC.festAndEra.body}
              </p>
            </Block>
          </FadeUp>
        </div>

        <div className="mt-16 md:mt-24">
          <FestModel />
        </div>
        <p className="text-label mt-8 text-muted">FEST data model</p>
      </div>
    </section>
  );
}
