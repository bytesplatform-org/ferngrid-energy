import { Children, Fragment, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { FaqSource } from "@/lib/faq/types";
import { ArrowUpRight } from "../ui/primitives";
import { TransitionLink } from "../ui/transition-link";

const linkCls = "font-medium text-carbon underline decoration-fern decoration-2 underline-offset-4 hover:text-fern";

/** "R1." style requirement numbers at the start of a paragraph get a small fern tag. */
function withRequirementTag(children: ReactNode): ReactNode {
  const list = Children.toArray(children);
  const first = list[0];
  if (typeof first !== "string") return children;
  const m = /^(R\d+\.)([\s\S]*)$/.exec(first);
  if (!m) return children;
  return (
    <>
      <span className="font-condensed mr-1 inline-block rounded-[6px] bg-carbon px-1.5 py-0.5 text-[0.85em] leading-none text-fern">{m[1]}</span>
      {m[2]}
      {list.slice(1).map((c, i) => (
        <Fragment key={i}>{c}</Fragment>
      ))}
    </>
  );
}


const components: Components = {
  p: ({ children }) => <p data-ans>{withRequirementTag(children)}</p>,
  ul: ({ children }) => <ul data-ans className="faq-ul space-y-2">{children}</ul>,
  ol: ({ children }) => <ol data-ans className="faq-ol list-decimal space-y-2 pl-6">{children}</ol>,
  li: ({ children }) => (
    <li className="faq-li relative pl-6">
      <span aria-hidden className="faq-dot" />
      {children}
    </li>
  ),
  a: ({ href = "", children }) =>
    href.startsWith("/") && !href.startsWith("//") ? (
      <TransitionLink href={href} className={linkCls}>
        {children}
      </TransitionLink>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer" className={linkCls}>
        {children}
      </a>
    ),
  strong: ({ children }) => <strong className="font-semibold text-carbon">{children}</strong>,
  h1: ({ children }) => <p data-ans className="font-semibold text-carbon">{children}</p>,
  h2: ({ children }) => <p data-ans className="font-semibold text-carbon">{children}</p>,
  h3: ({ children }) => <p data-ans className="font-semibold text-carbon">{children}</p>,
  img: () => null,
};

/**
 * One FAQ answer, rendered on the server from the Markdown stored in the
 * database, in the page's existing answer style (fern bullets, dashed
 * sub-bullets, "R1." tags, source pills). Raw HTML in the Markdown is ignored.
 */
export function FaqAnswer({ markdown, sources }: { markdown: string; sources: FaqSource[] }) {
  return (
    <div className="faq-answer max-w-[72ch] space-y-4 pb-8 text-[15px] leading-relaxed text-carbon/80 md:pb-10 md:text-[1.05rem]">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
      {sources.length > 0 && (
        <div data-ans className="flex flex-wrap gap-2 pt-2">
          {sources.map((s) => (
            <a
              key={s.href + s.text}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-label inline-flex items-center gap-2 rounded-full px-3 py-2 text-carbon ring-1 ring-carbon/20 transition-colors hover:bg-carbon hover:text-paper"
            >
              {s.text}
              <ArrowUpRight />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
