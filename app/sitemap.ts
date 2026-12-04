import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { MetadataRoute } from "next";
import { ROUTES, SITE } from "@/lib/content";
import { listPublishedArticles } from "@/lib/articles/public";
import { listPublishedForms } from "@/lib/forms/public";

/**
 * Served at /sitemap.xml. Built from the `app` directory itself: every folder
 * holding a `page.tsx` becomes a URL, so a new page is listed without editing
 * this file. Published articles (the `[slug]` route) are added from the
 * database with their last-modified date; the sitemap is cached and refreshed
 * when an article is saved (the "articles" cache tag).
 *
 * Skipped: private folders (`_components`), parallel-route slots (`@modal`),
 * intercepted routes (`(.)photo`), and dynamic segments (`[slug]`), which have
 * no single URL; list a dynamic route's URLs in EXTRA_URLS. Route groups
 * (`(marketing)`) are walked into but add nothing to the path.
 */

/**
 * Routes that have a page but should stay out of the sitemap, e.g. "/thank-you".
 * An entry also excludes everything under it ("/admin" covers "/admin/faq").
 */
const EXCLUDE = new Set<string>(["/admin", "/admin-login", "/unsubscribe"]);

const isExcluded = (route: string) =>
  [...EXCLUDE].some((ex) => route === ex || route.startsWith(`${ex}/`));

/** URLs the folder scan can't find, such as the pages of a dynamic route (articles are added below). */
const EXTRA_URLS: string[] = [];

const PAGE_FILE = /^page\.(tsx|ts|jsx|js|mdx|md)$/;

function findRoutes(dir: string, route: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const routes = entries.some((e) => e.isFile() && PAGE_FILE.test(e.name)) ? [route || "/"] : [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const name = entry.name;
    if (/^[_@[]/.test(name) || name.startsWith("(.")) continue;
    const isGroup = name.startsWith("(") && name.endsWith(")");
    routes.push(...findRoutes(join(dir, name), isGroup ? route : `${route}/${name}`));
  }
  return routes;
}

/**
 * The page folders. The app/ sources are traced into the deployment for this
 * route (outputFileTracingIncludes in next.config.ts); if the folder still can't
 * be read at runtime, fall back to the site's known pages.
 */
function staticRoutes(): string[] {
  try {
    return findRoutes(join(process.cwd(), "app"), "");
  } catch (err) {
    console.error("sitemap: couldn't scan app/, using the known pages.", err);
    return Object.values(ROUTES);
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes = staticRoutes()
    .filter((route) => !isExcluded(route))
    .concat(EXTRA_URLS);

  const pages: MetadataRoute.Sitemap = [...new Set(routes)]
    .sort((a, b) => (a === "/" ? -1 : b === "/" ? 1 : a.localeCompare(b)))
    .map((route) => ({
      url: route === "/" ? SITE.url : `${SITE.url}${route}`,
      changeFrequency: "monthly",
      priority: route === "/" ? 1 : 0.8,
    }));

  const articles: MetadataRoute.Sitemap = (await listPublishedArticles())
    .filter((a) => !isExcluded(`/${a.slug}`))
    .map((a) => ({
      url: `${SITE.url}/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: "monthly",
      priority: 0.7,
    }));

  // Forms built in the admin (/forms/{id}); the contact form is /contact.
  const forms: MetadataRoute.Sitemap = (
    await listPublishedForms().catch((err) => {
      console.error("sitemap: couldn't list forms.", err);
      return [];
    })
  )
    .filter((f) => !isExcluded(`/forms/${f.id}`))
    .map((f) => ({
      url: `${SITE.url}/forms/${f.id}`,
      lastModified: f.updatedAt,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  return [...pages, ...articles, ...forms];
}
