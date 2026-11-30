import { Cursor } from "./cursor";
import { Loader } from "./loader";
import { Nav } from "./nav";
import { SmoothScroll } from "./motion/smooth-scroll";

/** Website chrome around every public page (and the 404): skip link, smooth scroll, nav, cursor, loader. */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-full focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:text-carbon"
      >
        Skip to content
      </a>
      <SmoothScroll />
      <Nav />
      {children}
      <Cursor />
      <Loader />
    </>
  );
}
