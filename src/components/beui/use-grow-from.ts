import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { animate, type TargetAndTransition, type Transition } from 'motion/react'
import { EASE_OUT } from '@/lib/ease'

/** Where the panel starts: translated and scaled so it covers the control that opened it */
export interface GrowFrom {
  x: number
  y: number
  scale: number
}

/**
 * Makes a centred panel appear to grow out of the control that opened it.
 *
 * On mount the panel is measured against `originRef`'s rect and starts
 * translated/scaled down to that rect, then animates to its own place. The
 * transform is driven here, imperatively, so the caller's `motion` panel must
 * animate opacity only — a `scale`/`y` in its `animate` would fight this. The
 * returned `from` is what the caller hands to the panel's `exit` so it shrinks
 * back toward the control. With no origin, or under reduced motion, `from`
 * stays null and the caller keeps its plain fade. Callers may pass `transition`
 * to override the default 180ms ease-out grow curve.
 */
export function useGrowFrom(
  open: boolean,
  originRef: RefObject<HTMLElement | null> | undefined,
  reduce: boolean | null,
  transition?: Transition,
): { panelRef: RefObject<HTMLDivElement | null>; from: GrowFrom | null } {
  const panelRef = useRef<HTMLDivElement>(null)
  const [from, setFrom] = useState<GrowFrom | null>(null)
  // Read via ref so inline transition objects never re-trigger the mount grow on re-render
  const transitionRef = useRef(transition)
  transitionRef.current = transition

  useLayoutEffect(() => {
    if (!open) {
      setFrom(null)
      return
    }
    const panel = panelRef.current
    const origin = originRef?.current
    if (!panel || !origin) return
    const p = panel.getBoundingClientRect()
    const o = origin.getBoundingClientRect()
    if (p.width === 0 || p.height === 0) return
    const target: GrowFrom = {
      x: o.left + o.width / 2 - (p.left + p.width / 2),
      y: o.top + o.height / 2 - (p.top + p.height / 2),
      // Fit inside the control on both axes; a floor keeps a zero-size
      // control from collapsing the panel to nothing
      scale: Math.max(0.1, Math.min(o.width / p.width, o.height / p.height)),
    }
    setFrom(target)
    if (reduce) return
    void animate(
      panel,
      { x: [target.x, 0], y: [target.y, 0], scale: [target.scale, 1] },
      transitionRef.current ?? { duration: 0.18, ease: EASE_OUT },
    )
  }, [open, originRef, reduce])

  return { panelRef, from }
}

/** Exit target for a panel that grew from a control: shrink back onto it, else just fade */
export function growExit(
  from: GrowFrom | null,
  reduce: boolean | null,
  duration: number,
): TargetAndTransition {
  if (from && !reduce) {
    return {
      opacity: 0,
      x: from.x,
      y: from.y,
      scale: from.scale,
      transition: { duration, ease: EASE_OUT },
    }
  }
  return { opacity: 0, transition: { duration: reduce ? 0.15 : duration, ease: EASE_OUT } }
}
