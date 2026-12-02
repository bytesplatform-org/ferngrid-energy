import Image from "next/image";
import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { parseImageUrl } from "@/lib/articles/images";
import "./prose.css";

/**
 * Renders article Markdown (body and FAQ answers) to HTML on the server; the
 * admin editor's live preview uses the same component. Raw HTML in the
 * Markdown is not rendered, and unsafe link protocols (javascript: …) are
 * removed by react-markdown's default URL filter.
 *
 * - "# " headings become H2: the article title is the page's only H1.
 * - Images with a size fragment (#1200x800, added by the media picker) use
 *   next/image; others fall back to a plain lazy-loaded <img>.
 * - Links to this site use next/link; other links open as normal links.
 */
/** react-markdown passes its syntax-tree node as a prop; keep it off the DOM. */
function dom<T extends { node?: unknown }>(props: T): Omit<T, "node"> {
  const rest = { ...props };
  delete rest.node;
  return rest;
}

const components: Components = {
  h1: (props) => <h2 {...dom(props)} />,
  a: (allProps) => {
    const { href = "", children, ...props } = dom(allProps);
    if (href.startsWith("/") && !href.startsWith("//")) {
      return (
        <Link href={href} {...props}>
          {children}
        </Link>
      );
    }
    const external = /^https?:\/\//.test(href);
    return (
      <a href={href} {...props} {...(external && { rel: "noopener noreferrer" })}>
        {children}
      </a>
    );
  },
  img: ({ src, alt = "", title }) => {
    if (typeof src !== "string" || !src) return null;
    const { src: url, width, height } = parseImageUrl(src);
    if (width && height) {
      return (
        <Image
          src={url}
          alt={alt}
          title={title}
          width={width}
          height={height}
          sizes="(min-width: 800px) 720px, 100vw"
          className="fg-prose-img"
        />
      );
    }
    // eslint-disable-next-line @next/next/no-img-element -- size unknown (pasted URL without #WxH)
    return <img src={url} alt={alt} title={title} loading="lazy" decoding="async" className="fg-prose-img" />;
  },
  table: (props) => (
    <div className="fg-prose-table">
      <table {...dom(props)} />
    </div>
  ),
};

export function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={className ? `fg-prose ${className}` : "fg-prose"}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
