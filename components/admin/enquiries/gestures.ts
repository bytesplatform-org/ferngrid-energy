"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Touch gestures for the enquiry inbox, built on pointer events so they work
 * with a finger, a pen and (for dragging) a mouse.
 */

/* ---- swipe a row left or right (touch and pen) ------------------------------ */

export const SWIPE_THRESHOLD = 88;

/**
 * Horizontal swipe on a list row. The row keeps vertical scrolling
 * (`touch-action: pan-y`); a sideways move past SWIPE_THRESHOLD calls onSwipe.
 * Mouse pointers are ignored (they get hover buttons instead).
 */
export function useSwipe(onSwipe: (direction: "left" | "right") => void) {
  const [dx, setDx] = useState(0);
  const start = useRef<{ id: number; x: number; y: number; axis: "x" | "y" | null } | null>(null);
  const offset = useRef(0);
  const swiped = useRef(false);

  const reset = () => {
    start.current = null;
    offset.current = 0;
    setDx(0);
  };

  return {
    dx,
    props: {
      style: { touchAction: "pan-y" } as React.CSSProperties,
      onPointerDown(e: React.PointerEvent) {
        if (e.pointerType === "mouse") return;
        start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, axis: null };
      },
      onPointerMove(e: React.PointerEvent) {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const mx = e.clientX - s.x;
        const my = e.clientY - s.y;
        if (!s.axis) {
          if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
          s.axis = Math.abs(mx) > Math.abs(my) ? "x" : "y";
          if (s.axis === "x") (e.currentTarget as Element).setPointerCapture(e.pointerId);
        }
        if (s.axis !== "x") return;
        // Resist past the threshold so it feels like it "clicks" into place.
        const capped = Math.sign(mx) * Math.min(Math.abs(mx), SWIPE_THRESHOLD + (Math.abs(mx) - SWIPE_THRESHOLD) * 0.25);
        offset.current = Math.abs(mx) > SWIPE_THRESHOLD ? capped : mx;
        setDx(offset.current);
      },
      onPointerUp(e: React.PointerEvent) {
        const s = start.current;
        if (!s || s.id !== e.pointerId) return;
        const d = offset.current;
        if (s.axis === "x") {
          swiped.current = true;
          if (d >= SWIPE_THRESHOLD) onSwipe("right");
          else if (d <= -SWIPE_THRESHOLD) onSwipe("left");
        }
        reset();
      },
      onPointerCancel: reset,
      // A swipe ends with a click on the row: don't let it open the enquiry.
      onClickCapture(e: React.MouseEvent) {
        if (!swiped.current) return;
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}

/* ---- drag a card between board columns (mouse, touch and pen) ---------------- */

export type DragState<T extends string> = {
  id: string;
  x: number;
  y: number;
  /** Where the pointer grabbed the card, so it doesn't jump. */
  dx: number;
  dy: number;
  width: number;
  /** The column under the pointer ([data-drop] attribute). */
  over: T | null;
};

const LONG_PRESS_MS = 220;

/**
 * Drag and drop between columns marked `data-drop="<value>"`. A mouse starts
 * dragging after a few pixels; a finger after a short press (so a normal swipe
 * still scrolls the page). A tap is left to the card's own onClick.
 */
export function useCardDrag<T extends string>(onDrop: (id: string, to: T) => void) {
  const [drag, setDragState] = useState<DragState<T> | null>(null);
  const current = useRef<DragState<T> | null>(null);
  const setDrag = (next: DragState<T> | null) => {
    current.current = next;
    setDragState(next);
  };
  const active = useRef(false);
  const dragged = useRef(false);
  const pending = useRef<{ id: string; pointerId: number; x: number; y: number; el: HTMLElement; timer: number | null } | null>(null);
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  });

  // While a finger drags a card, stop the page from scrolling under it.
  useEffect(() => {
    const block = (e: TouchEvent) => {
      if (active.current) e.preventDefault();
    };
    document.addEventListener("touchmove", block, { passive: false });
    return () => document.removeEventListener("touchmove", block);
  }, []);

  const columnAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest("[data-drop]") as HTMLElement | null)?.dataset.drop as T | undefined;

  const begin = (x: number, y: number) => {
    const p = pending.current;
    if (!p) return;
    const r = p.el.getBoundingClientRect();
    try {
      p.el.setPointerCapture(p.pointerId);
    } catch {
      /* the pointer already ended */
    }
    active.current = true;
    dragged.current = true;
    navigator.vibrate?.(8);
    setDrag({ id: p.id, x, y, dx: p.x - r.left, dy: p.y - r.top, width: r.width, over: columnAt(x, y) ?? null });
  };

  const finish = (drop: boolean) => {
    const p = pending.current;
    if (p?.timer) clearTimeout(p.timer);
    pending.current = null;
    if (active.current) {
      active.current = false;
      const d = current.current;
      setDrag(null);
      if (drop && d?.over) onDropRef.current(d.id, d.over);
    }
  };

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finishRef.current(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dragging]);

  const cardProps = (id: string) => ({
    style: { touchAction: "manipulation" } as React.CSSProperties,
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      if (e.button !== 0) return;
      dragged.current = false;
      const el = e.currentTarget;
      const timer =
        e.pointerType === "mouse"
          ? null
          : window.setTimeout(() => {
              if (pending.current) begin(pending.current.x, pending.current.y);
            }, LONG_PRESS_MS);
      pending.current = { id, pointerId: e.pointerId, x: e.clientX, y: e.clientY, el, timer };
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      const p = pending.current;
      if (!p || p.pointerId !== e.pointerId) return;
      if (active.current) {
        const over = columnAt(e.clientX, e.clientY) ?? null;
        if (current.current) setDrag({ ...current.current, x: e.clientX, y: e.clientY, over });
        return;
      }
      const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (e.pointerType === "mouse") {
        if (moved > 5) begin(e.clientX, e.clientY);
      } else if (moved > 8) {
        // Moved before the long press: the finger is scrolling, not dragging.
        finish(false);
      }
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onClickCapture(e: React.MouseEvent) {
      if (!dragged.current) return;
      dragged.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onContextMenu(e: React.MouseEvent) {
      // A long press on touch would otherwise open the browser's menu.
      if (active.current || pending.current) e.preventDefault();
    },
  });

  return { drag, cardProps };
}
