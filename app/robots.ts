import type { MetadataRoute } from "next";
import { SITE } from "@/lib/content";

/** Served at /robots.txt: allow all crawlers (except the admin panel) and point them at the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/admin-login"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
