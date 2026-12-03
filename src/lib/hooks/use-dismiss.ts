"use client";

import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

/**
 * What the dismissing gesture does to the control it landed on.
 *
 * `"pass-through"` is the platform norm (native popover light-dismiss): the
 * tap closes the overlay *and* activates whatever was under it. Use
 * `"consume"` where the open overlay sits over or beside controls that would
 * be costly to trigger by accident — the dismissal then swallows the
 * activation too, so the gesture only closes.
 */
export type DismissBehavior = "pass-through" | "consume";

export interface DismissOptions {
  /** Default `"pass-through"`. */
  behavior?: DismissBehavior;
  /** Dismiss on Escape as well. Default true. */
  escape?: boolean;
  /** Return true for an outside target that should *not* dismiss. Must be stable. */
  ignore?: (target: Element) => boolean;
  /**
   * Take Escape before the layers underneath. Default true. Pass false for an
   * affordance that answers Escape itself but must never stand between one
   * press and a real overlay — a hover tooltip in an open drawer would
   * otherwise cost the user a second press to close the drawer.
   */
  claim?: boolean;
}

/**
 * What every currently open dismiss scope counts as inside itself. A consumed
 * dismissal reads this to tell a stray gesture from one that belongs to an
 * overlay in front of it: overlays have no shared z-order to consult, but the
 * one the gesture landed in has said as much by registering it. Insertion order
 * is the stacking order (see `isTopDismissScope`).
 */
const openScopes = new Set<(target: Element) => boolean>();

function claimedByAnotherScope(
  self: (target: Element) => boolean,
  target: Element,
) {
  for (const scope of openScopes) {
    if (scope !== self && scope(target)) return true;
  }
  return false;
}

/**
 * Register an open overlay so that the layers underneath it can leave a
 * dismissal gesture alone: Escape then closes the topmost thing first instead
 * of everything that happens to listen — a drawer under an open select, a
 * popover or a popconfirm. Returns the release. `inside` must be stable.
 *
 * Claim on the open transition only. Re-claiming (because an effect re-ran on a
 * new callback) would move the layer to the top of the stack and take Escape
 * from whatever opened after it.
 */
export function claimDismissScope(
  inside: (target: Element) => boolean,
): () => void {
  openScopes.add(inside);
  return () => {
    openScopes.delete(inside);
  };
}

/** True while any overlay registered here is open */
export function hasOpenDismissScope(): boolean {
  return openScopes.size > 0;
}

/**
 * True when the caller is the layer an Escape should close: the one that opened
 * last. An overlay always opens after whatever it sits on — a select inside a
 * drawer, a confirm dialog over it — so "claimed last" is "on top", and one
 * press peels one layer. A caller that never claimed a scope (a tooltip, the
 * alert island, a drawer listening underneath) passes nothing and is told to
 * stand down whenever any overlay is open.
 */
export function isTopDismissScope(
  inside?: (target: Element) => boolean,
): boolean {
  if (openScopes.size === 0) return true;
  if (!inside) return false;
  return [...openScopes].at(-1) === inside;
}

// preventDefault on pointerdown does not suppress the click that follows, so
// consuming a gesture means swallowing that click itself. The swallower
// deliberately outlives the effect that installed it — the dismissal it
// belongs to has already unmounted or re-rendered by the time the click lands.
// It releases on that click, or on the next gesture if the pointer is dragged
// away and no click ever arrives, so it can never eat a later one. A keydown
// releases it too: a gesture that ends with neither a click nor a cancel would
// otherwise leave it armed, and the click Enter synthesizes on some focused
// control is not the one this dismissal was owed.
function consumeActivation(source: Event) {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    release();
  };
  const restart = (event: Event) => {
    if (event !== source) release();
  };
  const release = () => {
    window.removeEventListener("click", swallow, true);
    window.removeEventListener("pointerdown", restart, true);
    window.removeEventListener("pointercancel", restart, true);
    window.removeEventListener("keydown", release, true);
  };
  window.addEventListener("click", swallow, true);
  window.addEventListener("pointerdown", restart, true);
  window.addEventListener("pointercancel", restart, true);
  window.addEventListener("keydown", release, true);
}

/**
 * Close an open overlay on Escape or a pointerdown outside `ref`. Pass `null`
 * for `ref` when what counts as inside isn't one element, and say so with
 * `ignore` instead.
 *
 * The pointerdown listener is capture-phase: a bubble-phase one is blinded by
 * any handler in between that stops propagation, and an overlay cannot know
 * what it is layered over. `onDismiss` and `ignore` must be stable (wrap in
 * useCallback) so the listeners aren't re-bound every render while open.
 */
export function useDismiss(
  open: boolean,
  onDismiss: () => void,
  ref: RefObject<HTMLElement | null> | null,
  {
    behavior = "pass-through",
    escape: dismissOnEscape = true,
    ignore,
    claim = true,
  }: DismissOptions = {},
) {
  // The latest callbacks without re-running the effect below: re-running it
  // would release and re-claim the layer, which moves it to the top of the
  // stack and steals Escape from whatever opened after it.
  const latest = useRef({ onDismiss, ignore, behavior, dismissOnEscape });
  useLayoutEffect(() => {
    latest.current = { onDismiss, ignore, behavior, dismissOnEscape };
  });

  useEffect(() => {
    if (!open) return;
    const inside = (target: Element) =>
      Boolean(ref?.current?.contains(target)) ||
      Boolean(latest.current.ignore?.(target));
    const onKey = (event: KeyboardEvent) => {
      // Only the topmost overlay answers: two stacked popovers used to close
      // together on one press.
      if (
        latest.current.dismissOnEscape &&
        event.key === "Escape" &&
        isTopDismissScope(claim ? inside : undefined)
      ) {
        latest.current.onDismiss();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || inside(target)) return;
      // Outside this overlay, but inside one that is also open: the gesture is
      // that overlay's to answer, and swallowing its click from behind would
      // cost the user the control they actually aimed at.
      if (
        latest.current.behavior === "consume" &&
        !claimedByAnotherScope(inside, target)
      ) {
        consumeActivation(event);
      }
      latest.current.onDismiss();
    };
    const release = claim ? claimDismissScope(inside) : () => {};
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      release();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, [open, ref, claim]);
}
