"use client";

import { useState, useTransition } from "react";
import { unsubscribe } from "@/lib/marketing/unsubscribe-actions";

/** Asks before unsubscribing, so a link scanner opening the page doesn't do it by accident. */
export function UnsubscribeForm({ token, email, contact }: { token: string; email: string; contact: string }) {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (done)
    return (
      <div role="status">
        <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight text-fern">You&apos;re unsubscribed.</p>
        <p className="mt-4 text-carbon/75">{email} won&apos;t get these emails any more. Replies to anything you&apos;ve asked us about still reach you.</p>
      </div>
    );
  return (
    <div>
      <p className="text-lg leading-relaxed text-carbon/80">
        Stop sending news and updates to <span className="font-medium text-carbon">{email}</span>?
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await unsubscribe(token);
            if (res.ok) setDone(true);
            else setFailed(true);
          })
        }
        className="mt-8 inline-flex h-12 items-center rounded-full bg-carbon px-7 text-[15px] font-medium text-paper transition-colors hover:bg-ink disabled:cursor-wait"
      >
        {pending ? "Unsubscribing…" : "Unsubscribe"}
      </button>
      {failed && (
        <p role="alert" className="mt-4 text-carbon">
          That didn&apos;t work. Please try again, or email us at {contact} and we&apos;ll take you off the list.
        </p>
      )}
    </div>
  );
}
