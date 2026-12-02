"use client";

import Image from "next/image";
import { Fragment, useRef, useState } from "react";
import { Block } from "./content/block";
import { useContent } from "./content/content-provider";
import { useMediaImage } from "./content/media";
import { ArcSurface } from "./motion/arc-surface";
import { gsap, ScrollTrigger, SplitText, useGSAP, MQ } from "./motion/gsap";
import { cx } from "./ui/primitives";
import { TRIAD_DIM, TRIAD_FONT } from "./triad-intro";
import servicesImg from "@/public/images/our-services.webp";
import trainingImg from "@/public/images/training-services.webp";

/** Scroll distance (viewport heights) the story stays pinned for. */
const PIN_VH = 6.1;
/**
 * Extra pinned distance (viewport heights) after the story ends: the footer
 * slides up over the finished scene like a card (see ClosingCta `stackOver`).
 */
const COVER_VH = 1;
/** Scroll distance (viewport heights) of the approach, from "top 80%" to the pin. */
const APPROACH_VH = 0.8;
/** Final scale of the dive: well past the point where the "I" fills the screen. */
const ZOOM_MAX = 90;
/** Largest size (px) the glyph itself is ever drawn at during the dive. */
const TEXT_PX_CAP = 7000;
/** Half the width of the I's stroke, in em (Dosis bold). */
const STEM_HALF_EM = 0.066;
const TRIAD_SIZE = TRIAD_FONT;

/** Static layout (no JS / reduced motion): the two services side by side with their photos. */
function StaticLayout() {
  const { home, fragments } = useContent();
  const TRIAD = home.triad;
  const servicesPhoto = useMediaImage("ourServices", servicesImg, "");
  const trainingPhoto = useMediaImage("trainingServices", trainingImg, "");
  const rows = [
    {
      id: "our-services",
      key: "ourServices" as const,
      itemsKey: "serviceSteps" as const,
      ...home.ourServices,
      img: servicesPhoto,
      items: fragments.serviceSteps,
    },
    {
      id: "training-services",
      key: "trainingServices" as const,
      itemsKey: "trainingOfferings" as const,
      ...home.trainingServices,
      img: trainingPhoto,
      items: fragments.trainingOfferings,
    },
  ];
  return (
    <div className="mx-auto max-w-[1600px] pb-24 md:pb-32">
      <h2
        id="services-title"
        className="font-condensed text-condensed-xl uppercase"
      >
        <Block path={["home", "triad", 0]} as="span" className="block text-paper/35">
          <span className="block text-paper/35">{TRIAD[0]}</span>
        </Block>{" "}
        <Block path={["home", "triad", 1]} as="span" className="block">
          <span className="block">{TRIAD[1]}</span>
        </Block>{" "}
        <Block path={["home", "triad", 2]} as="span" className="block text-paper/35">
          <span className="block text-paper/35">{TRIAD[2]}</span>
        </Block>
      </h2>
      <div className="mt-16 grid gap-16 lg:grid-cols-2 lg:gap-10">
        {rows.map((r) => (
          <article key={r.id} id={r.id} className="scroll-mt-24">
            <div className="relative aspect-[16/10] overflow-hidden rounded-[18px]">
              <Image
                {...r.img}
                alt={r.img.alt}
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="photo object-cover"
              />
            </div>
            <Block path={["home", r.key, "title"]} as="h3" className="mt-8 text-2xl font-medium tracking-tight md:text-3xl">
              <h3 className="mt-8 text-2xl font-medium tracking-tight md:text-3xl">
                {r.title}
              </h3>
            </Block>
            <Block path={["home", r.key, "body"]} className="mt-4 max-w-[60ch] text-base leading-relaxed text-muted md:text-lg">
              <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-muted md:text-lg">
                {r.body}
              </p>
            </Block>
            <ul className="mt-6 flex flex-wrap gap-2">
              {r.items.map((it, i) => (
                <li
                  key={it}
                  className="text-label rounded-full px-3 py-1.5 text-paper ring-1 ring-paper/20"
                >
                  <Block path={["fragments", r.itemsKey, i]} as="span">
                    {it}
                  </Block>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}

/**
 * Software. Services. Training. — a pinned, scroll-scrubbed story:
 * 1. The three words stand huge; the photo shows only through SERVICES.
 * 2. The camera dives through the "I" into the photo (Our Services).
 * 3. The copy rises line by line; the four service steps light up along a fern rail.
 * 4. The scene recedes like a card; the training photo wipes up over it, a giant
 *    TRAINING rises letter by letter, the copy follows and the offerings light up
 *    along a fern rail.
 * Static two-column layout without JS / under reduced motion.
 */
export function ServicesTraining() {
  const ref = useRef<HTMLElement>(null);
  const [story, setStory] = useState(false);
  const { home, fragments } = useContent();
  const { ourServices, trainingServices } = home;
  const TRIAD = home.triad;
  /** The word the camera dives through (the triad's middle word), and the letter it dives into: its "I", else the middle letter. */
  const HOLE_WORD = TRIAD[1].toUpperCase();
  const HOLE_CHAR = HOLE_WORD.includes("I") ? HOLE_WORD.indexOf("I") : Math.floor(HOLE_WORD.length / 2);
  const servicesPhoto = useMediaImage("ourServices", servicesImg, "A person working on a laptop at a white desk in a bright, minimal room");
  const trainingPhoto = useMediaImage(
    "trainingServices",
    trainingImg,
    "Empty boardroom with a long timber table, black office chairs and a blank presentation screen",
  );

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add(MQ.motion, () => {
      setStory(true);
      return () => setStory(false);
    });
  });

  useGSAP(
    () => {
      const section = ref.current;
      const stage = section?.querySelector<HTMLElement>("[data-stage]");
      if (!story || !section || !stage) return;
      const q = gsap.utils.selector(section);
      const hole = q("[data-hole]")[0] as unknown as SVGGElement;
      const holeText = q("[data-hole-text]")[0] as unknown as SVGTextElement;

      // The dive: scale the word about the centre of its "I", exponentially
      // (ZOOM_MAX ** t), which reads as a steady push rather than a lurch. The
      // transform is written directly (translate · scale · translate back) so the
      // origin can never shift mid-zoom.
      //
      // Chrome mis-renders text once it is drawn ~10,000px tall, so the real glyph
      // is only scaled until it reaches TEXT_PX_CAP. By then only the I's stroke is
      // on screen, and the photo is clipped to that same rectangle for the rest of
      // the dive: visually seamless, and nothing huge is ever rasterised.
      const plate = q("[data-plate]")[0] as HTMLElement;
      const clip = q("[data-svc-clip]")[0] as HTMLElement;
      const zoom = { t: 0 };
      const glyph = { cx: 0, cy: 0, half: 0, font: 0 };
      const measureGlyph = () => {
        try {
          const ext = holeText.getExtentOfChar(HOLE_CHAR);
          const origin = holeText.getStartPositionOfChar(HOLE_CHAR);
          glyph.font = parseFloat(getComputedStyle(holeText).fontSize);
          glyph.cx = ext.x + ext.width / 2; // the I's stroke is centred in its advance
          glyph.cy = origin.y - glyph.font * 0.35; // middle of the capital
          glyph.half = glyph.font * STEM_HALF_EM;
        } catch {
          glyph.cx = stage.clientWidth / 2;
          glyph.cy = stage.clientHeight / 2;
        }
      };
      const applyZoom = () => {
        measureGlyph(); // cheap; always matches the font actually rendered
        const sc = Math.pow(ZOOM_MAX, zoom.t);
        const handoff = glyph.font ? TEXT_PX_CAP / glyph.font : ZOOM_MAX;
        const { cx, cy, half } = glyph;
        if (sc < handoff) {
          plate.style.display = "";
          clip.style.clipPath = "";
          hole.setAttribute(
            "transform",
            `translate(${cx} ${cy}) scale(${sc}) translate(${-cx} ${-cy})`,
          );
        } else {
          plate.style.display = "none";
          const left = cx - sc * half;
          const right = stage.clientWidth - (cx + sc * half);
          clip.style.clipPath = `inset(0px ${Math.max(0, right)}px 0px ${Math.max(0, left)}px)`;
        }
      };
      applyZoom();
      const onRefresh = () => applyZoom();
      ScrollTrigger.addEventListener("refresh", onRefresh);
      document.fonts?.ready.then(onRefresh);

      // Body copy: masked lines (padding keeps descenders inside the masks).
      const splits = q("[data-lines]").map((el) =>
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "st-line",
        }),
      );
      splits.forEach((s) =>
        gsap.set(s.masks, {
          paddingBottom: "0.2em",
          marginBottom: "-0.2em",
          paddingTop: "0.05em",
          marginTop: "-0.05em",
        }),
      );
      const svcLines = splits[0].lines;
      const trnLines = splits[1].lines;

      // Explicit starting states for every staggered target (a staggered fromTo
      // only pre-renders its first target).
      gsap.set(q("[data-tri]"), { xPercent: -50, yPercent: -50 });
      gsap.set(q("[data-tri-word]"), { yPercent: 110 });
      gsap.set(q("[data-svc-word]"), { yPercent: 110 });
      gsap.set(q("[data-trn-word]"), { yPercent: 110 });
      gsap.set([...svcLines, ...trnLines], { yPercent: 105 });
      gsap.set(q("[data-step]"), { autoAlpha: 0.18, x: -16 });
      gsap.set(q("[data-node]"), { scale: 0 });
      gsap.set(q("[data-tchar]"), { yPercent: 105 });
      gsap.set(q("[data-trn-step]"), { autoAlpha: 0.18, x: -16 });
      gsap.set(q("[data-tri2]"), { yPercent: 100 });
      gsap.set(q("[data-tri2-word]"), { yPercent: 110 });

      // The pin on its own…
      const pinST = ScrollTrigger.create({
        trigger: stage,
        start: "top top",
        end: () => `+=${window.innerHeight * (PIN_VH + COVER_VH)}`,
        pin: true,
        invalidateOnRefresh: true,
      });

      // …and one scrubbed timeline for the whole sequence.
      const pin = gsap.timeline({ defaults: { ease: "none" } });
      pin
        // 1 → 2. side words leave; the camera dives through the "I"
        .to(
          q("[data-tri='top'] [data-tri-word]"),
          { yPercent: -110, duration: 0.3, ease: "power2.in" },
          0,
        )
        .to(
          q("[data-tri='bottom'] [data-tri-word]"),
          { yPercent: 110, duration: 0.3, ease: "power2.in" },
          0,
        )
        .fromTo(
          zoom,
          { t: 0 },
          { t: 1, duration: 1.2, ease: "power1.inOut", onUpdate: applyZoom },
          0.15,
        )
        .fromTo(
          q("[data-svc-media]"),
          { scale: 1.25 },
          { scale: 1, duration: 1.2 },
          0.15,
        )
        // the photo dims gradually all the way through the dive
        .fromTo(
          q("[data-svc-shade]"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 1.2, ease: "power1.in" },
          0.15,
        )
        .fromTo(
          q("[data-svc-content]"),
          { autoAlpha: 0 },
          { autoAlpha: 1, duration: 0.05 },
          1.35,
        )
        // 3. Our Services
        .to(
          q("[data-svc-word]"),
          { yPercent: 0, duration: 0.3, stagger: 0.08, ease: "power3.out" },
          1.4,
        )
        .fromTo(
          q("[data-svc-rule]"),
          { scaleX: 0 },
          { scaleX: 1, duration: 0.3, ease: "power2.out" },
          1.55,
        )
        .to(
          svcLines,
          { yPercent: 0, duration: 0.3, stagger: 0.07, ease: "power3.out" },
          1.6,
        )
        .fromTo(
          q("[data-rail-fill]"),
          { scaleY: 0 },
          // reaches the last step as it lights up (0.3 between steps)
          { scaleY: 1, duration: (fragments.serviceSteps.length - 1) * 0.3 + 0.2 },
          2.15,
        );
      q("[data-step]").forEach((step, i) => {
        const at = 2.15 + i * 0.3;
        pin
          .to(
            step,
            { autoAlpha: 1, x: 0, duration: 0.18, ease: "power3.out" },
            at,
          )
          .to(
            step.querySelector("[data-node]"),
            { scale: 1, duration: 0.14, ease: "back.out(3)" },
            at,
          );
      });
      pin
        .addLabel("services", 3.4)
        // 4. the site's usual section change, played inside the pin: a carbon
        // panel with the rounded (arc) top rises over Our Services at full speed
        // while the services scene drifts up at ~60% speed (the ArcSurface
        // parallax), landing on the triad with only TRAINING lit (client mock-up).
        .fromTo(
          q("[data-tri2]"),
          { yPercent: 100 },
          { yPercent: 0, duration: 0.8, ease: "none" },
          3.7,
        )
        .fromTo(
          q("[data-svc-scene]"),
          { yPercent: 0 },
          { yPercent: -60, duration: 0.8, ease: "none" },
          3.7,
        )
        // the three words rise in, all lit, as the panel arrives (as in TriadIntro)
        .to(q("[data-tri2-word]"), { yPercent: 0, duration: 0.45, stagger: 0.06, ease: "power3.out" }, 3.95)
        // hold on all three, then only TRAINING stays lit
        .fromTo(
          q("[data-tri2-word='dim']"),
          { color: "#f8f9f7" },
          { color: TRIAD_DIM, duration: 0.2, ease: "power2.inOut" },
          4.65,
        )
        .fromTo(
          q("[data-trn-panel]"),
          { clipPath: "inset(100% 0% 0% 0% round 0px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            duration: 0.8,
            ease: "power3.inOut",
          },
          5.05,
        )
        .fromTo(
          q("[data-trn-media]"),
          { yPercent: 18, scale: 1.15 },
          { yPercent: 0, scale: 1, duration: 0.9, ease: "power3.out" },
          5.05,
        )
        .to(
          q("[data-tchar]"),
          { yPercent: 0, duration: 0.5, stagger: 0.05, ease: "power3.out" },
          5.55,
        )
        .to(
          q("[data-trn-word]"),
          { yPercent: 0, duration: 0.3, stagger: 0.08, ease: "power3.out" },
          5.8,
        )
        .fromTo(
          q("[data-trn-rule]"),
          { scaleX: 0 },
          { scaleX: 1, duration: 0.3, ease: "power2.out" },
          5.95,
        )
        .to(
          trnLines,
          { yPercent: 0, duration: 0.3, stagger: 0.06, ease: "power3.out" },
          6.0,
        )
        // the offerings light up along a fern rail, like the service steps
        .fromTo(
          q("[data-trn-rail-fill]"),
          { scaleY: 0 },
          { scaleY: 1, duration: (fragments.trainingOfferings.length - 1) * 0.3 + 0.2 },
          6.55,
        );
      q("[data-trn-step]").forEach((step, i) => {
        const at = 6.55 + i * 0.3;
        pin
          .to(step, { autoAlpha: 1, x: 0, duration: 0.18, ease: "power3.out" }, at)
          .to(step.querySelector("[data-node]"), { scale: 1, duration: 0.14, ease: "back.out(3)" }, at);
      });
      pin
        .addLabel("training", 7.45)
        .to({}, { duration: 0.6 }); // hold on the finished scene

      // Approach: the three words rise as the section arrives, before the pin.
      const approach = (pin.duration() * APPROACH_VH) / PIN_VH;
      const master = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: stage,
          start: "top 80%",
          end: () => `+=${window.innerHeight * (APPROACH_VH + PIN_VH)}`,
          scrub: 0.7,
          invalidateOnRefresh: true,
        },
      });
      master
        .to(
          q("[data-tri-word]"),
          {
            yPercent: 0,
            duration: approach * 0.6,
            stagger: approach * 0.12,
            ease: "power3.out",
          },
          approach * 0.1,
        )
        .add(pin, approach);

      // Anchors (#our-services / #training-services) land on their finished beats.
      const placeAnchors = () => {
        const total = master.duration();
        const span = window.innerHeight * (APPROACH_VH + PIN_VH);
        const startY = master.scrollTrigger!.start;
        const sectionTop = section.getBoundingClientRect().top + window.scrollY;
        for (const [id, label] of [
          ["our-services", "services"],
          ["training-services", "training"],
        ] as const) {
          const el = section.querySelector<HTMLElement>(
            `[data-anchor="${id}"]`,
          );
          if (!el) continue;
          const t = (approach + pin.labels[label]) / total;
          el.style.top = `${startY + t * span - sectionTop}px`;
        }
      };
      ScrollTrigger.addEventListener("refresh", placeAnchors);

      ScrollTrigger.sort();
      ScrollTrigger.refresh();

      return () => {
        ScrollTrigger.removeEventListener("refresh", placeAnchors);
        ScrollTrigger.removeEventListener("refresh", onRefresh);
        pinST.kill();
        splits.forEach((s) => s.revert());
      };
    },
    { scope: ref, dependencies: [story], revertOnUpdate: true },
  );

  return (
    <section
      ref={ref}
      aria-labelledby="services-title"
      className={cx(
        "surface-dark arc-next relative z-10",
        story ? "" : "px-5 md:px-10",
      )}
      // story: the stage starts right under the arc
      style={story ? { paddingTop: "var(--arc-depth)" } : undefined}
    >
      <ArcSurface tone="carbon-deep" parallax="[data-hr-inner]" />

      {!story ? (
        <StaticLayout />
      ) : (
        <>
          {/* Anchor targets, placed on their beats once the pin is measured. */}
          <span
            data-anchor="our-services"
            id="our-services"
            aria-hidden
            className="absolute left-0 h-px w-px"
          />
          <span
            data-anchor="training-services"
            id="training-services"
            aria-hidden
            className="absolute left-0 h-px w-px"
          />

          <div
            data-stage
            className="pin-screen relative overflow-hidden bg-carbon-deep"
          >
            {/* Inner wrapper: the footer pushes this back as it slides over. */}
            <div
              data-svc-inner
              className="absolute inset-0 origin-[50%_30%] will-change-transform"
            >
            <h2 id="services-title" className="sr-only">
              {TRIAD.map((w) => `${w}.`).join(" ")}
            </h2>

            {/* ---------------- Services scene ---------------- */}
            <div
              data-svc-scene
              className="absolute inset-0 will-change-transform"
            >
              {/* The photo runs one arc-depth below the screen (like `arc-prev`):
                  when the scene drifts up under the arc, the photo, not the
                  carbon stage, shows beside the curve. */}
              <div
                data-svc-clip
                className="absolute inset-x-0 top-0 bottom-[calc(-1*var(--arc-depth))]"
              >
                <div data-svc-media className="absolute inset-0">
                  <Image
                    {...servicesPhoto}
                    alt={servicesPhoto.alt}
                    fill
                    sizes="100vw"
                    className="photo object-cover object-[50%_35%]"
                  />
                </div>
                <div
                  data-svc-shade
                  aria-hidden
                  className="invisible absolute inset-0 opacity-0 [background:linear-gradient(to_right,rgb(18_22_10/0.9),rgb(18_22_10/0.72)_55%,rgb(18_22_10/0.55)),linear-gradient(to_top,rgb(18_22_10/0.6),transparent_50%)]"
                />
              </div>

              {/* Carbon plate with the word cut out of it: the photo shows only through SERVICES */}
              <svg
                data-plate
                aria-hidden
                className="absolute inset-0 size-full"
              >
                <defs>
                  <mask
                    id="services-hole"
                    maskUnits="userSpaceOnUse"
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                  >
                    <rect width="100%" height="100%" fill="#fff" />
                    <g data-hole>
                      <text
                        data-hole-text
                        x="50%"
                        y="50%"
                        dy="0.35em"
                        textAnchor="middle"
                        className="font-condensed"
                        style={{ fontSize: TRIAD_SIZE }}
                        fill="#000"
                      >
                        {HOLE_WORD}
                      </text>
                    </g>
                  </mask>
                </defs>
                <rect
                  width="100%"
                  height="100%"
                  className="fill-carbon-deep"
                  mask="url(#services-hole)"
                />
              </svg>

              {/* SOFTWARE. / TRAINING. above and below the cut-out word */}
              {(
                [
                  ["top", TRIAD[0], "calc(50% - 0.92em)", 0],
                  ["bottom", TRIAD[2], "calc(50% + 0.92em)", 2],
                ] as const
              ).map(([pos, word, top, idx]) => (
                <p
                  key={pos}
                  data-tri={pos}
                  aria-hidden
                  className="font-condensed absolute left-1/2 overflow-hidden leading-[0.9] whitespace-nowrap text-paper/25 uppercase"
                  style={{ fontSize: TRIAD_SIZE, top }}
                >
                  <Block path={["home", "triad", idx]} as="span" attrs={{ "data-tri-word": "" }} className="block pb-[0.04em]">
                    <span data-tri-word className="block pb-[0.04em]">
                      {word}
                    </span>
                  </Block>
                </p>
              ))}

              {/* Our Services */}
              <div
                data-svc-content
                className="invisible absolute inset-0 flex flex-col justify-center gap-8 px-5 pt-20 pb-8 md:px-10 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10 lg:pt-24"
              >
                <div className="lg:col-span-6">
                  <Block path={["home", "ourServices", "title"]} as="h3" attrs={{ "data-svc-word": "" }} className="font-condensed text-[clamp(2.5rem,6vw,6.5rem)] leading-[0.9] text-paper uppercase">
                  <h3 className="font-condensed text-[clamp(2.5rem,6vw,6.5rem)] leading-[0.9] text-paper uppercase">
                    {ourServices.title.split(" ").map((w, i) => (
                      <Fragment key={w}>
                        {i > 0 && " "}
                        <span className="inline-block overflow-hidden pb-[0.05em] align-bottom">
                          <span data-svc-word className="inline-block">
                            {w}
                          </span>
                        </span>
                      </Fragment>
                    ))}
                  </h3>
                  </Block>
                  <span
                    data-svc-rule
                    aria-hidden
                    className="mt-4 block h-[2px] w-20 origin-left bg-fern md:mt-6"
                  />
                  <Block
                    path={["home", "ourServices", "body"]}
                    attrs={{ "data-lines": "" }}
                    className="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-paper/85 md:mt-7 md:text-[clamp(1rem,1.2vw,1.2rem)]"
                  >
                    <p
                      data-lines
                      className="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-paper/85 md:mt-7 md:text-[clamp(1rem,1.2vw,1.2rem)]"
                    >
                      {ourServices.body}
                    </p>
                  </Block>
                </div>

                <ol className="relative lg:col-span-5 lg:col-start-8">
                  {/* rail */}
                  <span
                    aria-hidden
                    className="absolute top-2 bottom-2 left-[7px] w-px bg-paper/15"
                  >
                    <span
                      data-rail-fill
                      className="absolute inset-0 origin-top bg-fern"
                    />
                  </span>
                  {fragments.serviceSteps.map((s, si) => (
                    <li
                      key={s}
                      data-step
                      className="relative py-2 pl-10 md:py-[min(1.1rem,2svh)]"
                    >
                      <span
                        aria-hidden
                        className="absolute top-1/2 left-0 size-[15px] -translate-y-1/2 rounded-full bg-carbon-deep ring-1 ring-paper/30"
                      >
                        <span
                          data-node
                          className="absolute inset-[3px] rounded-full bg-fern"
                        />
                      </span>
                      <Block path={["fragments", "serviceSteps", si]} as="span" className="font-display block text-[clamp(1.2rem,2.2vw,2.25rem)] leading-tight text-paper">
                        <span className="font-display block text-[clamp(1.2rem,2.2vw,2.25rem)] leading-tight text-paper">
                          {s}
                        </span>
                      </Block>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* ---------------- Triad again, TRAINING lit (between Services and Training) ----------------
                Rises over the services scene with the site's curved section top: the
                arc sits above the screen-sized panel, so the panel is the stage
                height plus --arc-depth and ends with the arc just off screen. */}
            <div
              data-tri2
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-[calc(100%+var(--arc-depth))] will-change-transform"
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-x-0 top-0 block h-[var(--arc-depth)] w-full fill-carbon-deep"
              >
                <path d="M0 100 Q50 -100 100 100 Z" />
              </svg>
              <div className="absolute inset-x-0 bottom-0 top-[calc(var(--arc-depth)-1px)] flex flex-col items-center justify-center bg-carbon-deep px-5 pt-12 text-center">
                <div className="font-condensed leading-[0.88] uppercase" style={{ fontSize: TRIAD_SIZE }}>
                  {TRIAD.map((w, i) => (
                    <p key={w} className="overflow-hidden pb-[0.04em]">
                      <Block path={["home", "triad", i]} as="span" attrs={{ "data-tri2-word": i === 2 ? "lit" : "dim" }} className="inline-block">
                        <span data-tri2-word={i === 2 ? "lit" : "dim"} className="inline-block">
                          {w}
                        </span>
                      </Block>
                    </p>
                  ))}
                </div>
              </div>
            </div>

            {/* ---------------- Training panel (wipes up over the services scene) ---------------- */}
            <div
              data-trn-panel
              className="absolute inset-0 overflow-hidden bg-carbon-deep [clip-path:inset(100%_0%_0%_0%)]"
            >
              <div data-trn-media className="absolute inset-0">
                <Image
                  {...trainingPhoto}
                  alt={trainingPhoto.alt}
                  fill
                  sizes="100vw"
                  className="photo object-cover"
                />
              </div>
              <div
                aria-hidden
                className="absolute inset-0 [background:linear-gradient(to_right,rgb(18_22_10/0.92),rgb(18_22_10/0.7)_55%,rgb(18_22_10/0.5)),linear-gradient(to_top,rgb(18_22_10/0.75),transparent_55%)]"
              />

              {/* Giant word along the bottom edge */}
              <p
                aria-hidden
                className="font-condensed absolute inset-x-0 -bottom-[0.14em] flex justify-center overflow-hidden text-[24vw] leading-[0.9] text-paper/[0.08] uppercase"
              >
                {trainingServices.bigWord.split("").map((c, i) => (
                  <span key={i} data-tchar className="inline-block">
                    {c}
                  </span>
                ))}
              </p>

              <div className="absolute inset-0 flex flex-col justify-center gap-6 px-5 pt-20 pb-8 md:px-10 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10 lg:pt-24">
                <div className="lg:col-span-6">
                  <Block path={["home", "trainingServices", "title"]} as="h3" attrs={{ "data-trn-word": "" }} className="font-condensed text-[clamp(2.5rem,6vw,6.5rem)] leading-[0.9] text-paper uppercase">
                  <h3 className="font-condensed text-[clamp(2.5rem,6vw,6.5rem)] leading-[0.9] text-paper uppercase">
                    {trainingServices.title.split(" ").map((w, i) => (
                      <Fragment key={w}>
                        {i > 0 && " "}
                        <span className="inline-block overflow-hidden pb-[0.05em] align-bottom">
                          <span data-trn-word className="inline-block">
                            {w}
                          </span>
                        </span>
                      </Fragment>
                    ))}
                  </h3>
                  </Block>
                  <span
                    data-trn-rule
                    aria-hidden
                    className="mt-4 block h-[2px] w-20 origin-left bg-fern md:mt-6"
                  />
                  <Block
                    path={["home", "trainingServices", "body"]}
                    attrs={{ "data-lines": "" }}
                    className="mt-5 max-w-[56ch] text-[14px] leading-relaxed text-paper/85 md:mt-7 md:text-[clamp(1rem,1.15vw,1.15rem)]"
                  >
                    <p
                      data-lines
                      className="mt-5 max-w-[56ch] text-[14px] leading-relaxed text-paper/85 md:mt-7 md:text-[clamp(1rem,1.15vw,1.15rem)]"
                    >
                      {trainingServices.body}
                    </p>
                  </Block>
                </div>

                <ul className="relative lg:col-span-5 lg:col-start-8">
                  {/* rail (same as the service steps) */}
                  <span aria-hidden className="absolute top-2 bottom-2 left-[7px] w-px bg-paper/15">
                    <span data-trn-rail-fill className="absolute inset-0 origin-top bg-fern" />
                  </span>
                  {fragments.trainingOfferings.map((o, oi) => (
                    <li key={o} data-trn-step className="relative py-2 pl-10 md:py-[min(1.1rem,2svh)]">
                      <span
                        aria-hidden
                        className="absolute top-1/2 left-0 size-[15px] -translate-y-1/2 rounded-full bg-carbon-deep ring-1 ring-paper/30"
                      >
                        <span data-node className="absolute inset-[3px] rounded-full bg-fern" />
                      </span>
                      <Block path={["fragments", "trainingOfferings", oi]} as="span" className="font-display block text-[clamp(1.2rem,2.2vw,2.25rem)] leading-tight text-paper">
                        <span className="font-display block text-[clamp(1.2rem,2.2vw,2.25rem)] leading-tight text-paper">
                          {o}
                        </span>
                      </Block>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
