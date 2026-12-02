import Link from "next/link";
import { ROUTES } from "@/lib/content";
import { getContentStyles, getSiteContent } from "@/lib/site/content";
import { ContentProvider } from "./_components/content/content-provider";
import { SiteChrome } from "./_components/site-chrome";
import "./globals.css";

/**
 * 404 for unmatched URLs. The root layout no longer carries the website chrome
 * (that moved to app/(site)/layout.tsx so the admin panel stays clean), so this
 * page adds it back itself.
 */
export default async function NotFound() {
  const [content, styles] = await Promise.all([
    getSiteContent(),
    getContentStyles(),
  ]);
  return (
    <ContentProvider content={content} styles={styles}>
      <SiteChrome>
        <main
          id="main"
          className="surface-dark flex min-h-svh flex-col items-center justify-center gap-6 bg-carbon px-6 text-center"
        >
          <p className="text-label text-muted">404</p>
          <h1 className="font-display text-[clamp(2.5rem,6vw,5rem)] leading-none uppercase">
            Page not found
          </h1>
          <Link
            href={ROUTES.home}
            className="text-label rounded-full px-4 py-2 text-paper/80 ring-1 ring-paper/25 transition-colors hover:bg-paper hover:text-carbon"
          >
            Back to home
          </Link>
        </main>
      </SiteChrome>
    </ContentProvider>
  );
}
