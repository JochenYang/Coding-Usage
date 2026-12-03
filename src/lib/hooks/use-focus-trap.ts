"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * An `inert` subtree is laid out but cannot take focus — a closed Select's
 * options keep their rectangles, so `getClientRects` alone would hand them to
 * `focus()`, which silently does nothing and drops the caret on <body>.
 */
const usable = (el: HTMLElement) =>
  el.getClientRects().length > 0 && el.closest("[inert]") === null;

/** Containers whose trap is active right now. */
const activeTraps = new Set<HTMLElement>();

/**
 * Keep keyboard focus inside an open overlay, and hand it back on close.
 *
 * Without this, Tab walks straight out of a dialog or drawer into the page
 * behind the backdrop, and closing the overlay leaves focus on <body> so the
 * next Tab starts from the top of the document. `active` should follow the
 * overlay's `open` flag; the ref must point at the element that owns the
 * focusable content (the panel, not the backdrop).
 *
 * Overlays stack (a confirm dialog over a drawer, both trapping), so a trap
 * leaves Tab alone while the focus sits inside another active trap: that one
 * owns the press, and pulling focus back here would freeze it on one button.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
): void {
  // Where focus was when this overlay opened, read during render: by the time
  // the effect below runs, a child's autoFocus has already taken it, and the
  // trap would then "restore" focus to an element inside itself — which the
  // exit animation removes, dropping focus on <body>.
  const wasActive = useRef(false);
  const previous = useRef<HTMLElement | null>(null);
  if (active && !wasActive.current) {
    previous.current = document.activeElement as HTMLElement | null;
  }
  wasActive.current = active;

  useEffect(() => {
    if (!active) return;
    const container = ref.current;
    if (!container) return;
    const restoreTo = previous.current;
    const focusables = () =>
      [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(usable);

    // Move focus in only if it is not already inside (a child's autoFocus wins)
    if (!container.contains(document.activeElement)) {
      (focusables()[0] ?? container).focus({ preventScroll: true });
    }

    activeTraps.add(container);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const current = document.activeElement as HTMLElement | null;
      for (const other of activeTraps) {
        if (other !== container && current && other.contains(current)) return;
      }
      const list = focusables();
      const inside = current !== null && container.contains(current);
      if (list.length === 0) {
        event.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey) {
        if (!inside || current === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || current === last) {
        event.preventDefault();
        first.focus();
      }
    };
    // Capture phase: the overlay cannot know what a control inside it stops
    document.addEventListener("keydown", onKey, true);
    return () => {
      activeTraps.delete(container);
      document.removeEventListener("keydown", onKey, true);
      if (restoreTo && document.contains(restoreTo)) restoreTo.focus({ preventScroll: true });
    };
  }, [ref, active]);
}
