'use client'

import { useEffect, useState } from 'react'

/**
 * True only on devices that have a real hover (mouse / trackpad).
 *
 * Touch screens fire a phantom `:hover` on tap that sticks until the user taps
 * elsewhere, so a hover-gated effect (a ring segment popping out, a tooltip
 * following the pointer) would get stuck on there. Effects that read this
 * simply do not run on touch; tap and keyboard paths handle those devices.
 *
 * Ported from beui.dev (lib/hooks/use-hover-capable.ts).
 */
export function useHoverCapable(): boolean {
  const [canHover, setCanHover] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    // `any-` rather than the primary pointer: a touchscreen laptop with a mouse
    // attached does hover, and the primary pointer alone would say it cannot.
    const mq = window.matchMedia('(any-hover: hover) and (any-pointer: fine)')
    const update = () => setCanHover(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])

  return canHover
}
