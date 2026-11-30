import { SiteChrome } from "../_components/site-chrome";
import "../globals.css";

/** Public website pages. The admin panel (app/(admin)) has its own layout and styles. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
