"use client";
import type { BlockAnimation } from "@/lib/site/style";
import { gsap, MQ, ScrollTrigger, SplitText } from "../motion/gsap";
import { introPending, onIntro } from "../motion/intro";

/**
 * Plays a block's preset animation (chosen in the admin). Returns a cleanup.
 * Reduced-motion visitors see the block without motion.
 */
export function playPreset(el: HTMLElement, anim: BlockAnimation, { preview = false }: { preview?: boolean } = {}): () => void {
  if (anim.preset === "builtin" || anim.preset === "none") return () => {};
  const mm = gsap.matchMedia();
  mm.add(MQ.motion, () => {
    let split: SplitText | null = null;
    const { duration, delay, stagger } = anim;
    const build = (tl: gsap.core.Timeline, at: number) => {
      switch (anim.preset) {
        case "fade-up":
          tl.fromTo(el, { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration, ease: "expo.out" }, at);
          break;
        case "fade-in":
          tl.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration, ease: "power2.out" }, at);
          break;
        case "slide-left":
          tl.fromTo(el, { x: -80, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration, ease: "expo.out" }, at);
          break;
        case "slide-right":
          tl.fromTo(el, { x: 80, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration, ease: "expo.out" }, at);
          break;
        case "scale-in":
          tl.fromTo(el, { scale: 0.88, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration, ease: "expo.out" }, at);
          break;
        case "blur-in":
          tl.fromTo(el, { filter: "blur(14px)", autoAlpha: 0 }, { filter: "blur(0px)", autoAlpha: 1, duration, ease: "power2.out" }, at);
          break;
        case "word-reveal": {
          split = SplitText.create(el, { type: "lines,words", mask: "lines" });
          tl.fromTo(split.words, { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration, stagger, ease: "expo.out" }, at);
          break;
        }
        case "letter-cascade": {
          split = SplitText.create(el, { type: "words,chars" });
          gsap.set(el, { perspective: 800 });
          tl.fromTo(split.chars, { yPercent: 110, rotateX: -70, autoAlpha: 0 }, { yPercent: 0, rotateX: 0, autoAlpha: 1, duration, stagger, ease: "expo.out" }, at);
          break;
        }
        case "typewriter": {
          split = SplitText.create(el, { type: "words,chars" });
          tl.fromTo(split.chars, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01, stagger: Math.max(stagger, 0.02), ease: "none" }, at);
          break;
        }
        case "highlight-sweep":
        case "underline-draw": {
          const inner = el.querySelector<HTMLElement>("[data-fg-sweep]") ?? el;
          const size = anim.preset === "highlight-sweep" ? "40%" : "2px";
          gsap.set(inner, {
            backgroundImage: "linear-gradient(var(--color-fern, #87a96b), var(--color-fern, #87a96b))",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "0 92%",
            backgroundSize: `0% ${size}`,
            boxDecorationBreak: "clone",
            webkitBoxDecorationBreak: "clone",
          });
          tl.to(inner, { backgroundSize: `100% ${size}`, duration, ease: "power2.inOut" }, at);
          break;
        }
      }
    };

    let unregister: (() => void) | undefined;
    if (preview) {
      // Admin preview: play now, whatever the trigger.
      const tl = gsap.timeline({ delay: 0.15 + delay });
      build(tl, 0);
      return () => {
        tl.kill();
        (split as SplitText | null)?.revert();
      };
    }
    if (anim.trigger === "load") {
      if (introPending()) unregister = onIntro((tl) => build(tl, 0.5 + delay));
      else build(gsap.timeline({ delay: 0.1 + delay }), 0);
    } else {
      const tl = gsap.timeline({ paused: true, delay });
      build(tl, 0);
      const st = ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: () => tl.play() });
      return () => {
        st.kill();
        tl.kill();
        (split as SplitText | null)?.revert();
      };
    }
    return () => {
      unregister?.();
      (split as SplitText | null)?.revert();
    };
  });
  return () => mm.revert();
}
