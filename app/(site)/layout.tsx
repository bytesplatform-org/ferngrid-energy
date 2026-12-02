import { getContentStyles, getSiteContent } from "@/lib/site/content";
import { Analytics } from "../_components/analytics";
import { ContentProvider } from "../_components/content/content-provider";
import { SiteChrome } from "../_components/site-chrome";
import "../globals.css";

/**
 * Public website pages. The admin panel (app/(admin)) has its own layout and
 * styles. The page copy (lib/content.ts plus the admin's saved edits and
 * designs) is loaded once here, cached until the admin saves.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [content, styles] = await Promise.all([getSiteContent(), getContentStyles()]);
  return (
    <ContentProvider content={content} styles={styles}>
      <SiteChrome>{children}</SiteChrome>
      <Analytics />
    </ContentProvider>
  );
}
