import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/cn'

export interface TooltipProps {
  /** What the bubble says; empty (`''`, `null`, `undefined`, `false`) renders children alone — no bubble, no wrapper */
  text: ReactNode
  /** Bubble placement relative to the trigger (default top) */
  side?: 'top' | 'bottom' | 'left' | 'right'
  children: ReactNode
  /** Extra classes on the trigger wrapper */
  className?: string
  /** Extra classes on the bubble (e.g. max width for long text) */
  bubbleClassName?: string
  /**
   * Portal the bubble to `document.body` with fixed positioning instead of an
   * absolutely-positioned CSS bubble. Use it when the trigger sits inside an
   * `overflow` container or a low stacking context — both clip or bury a CSS
   * bubble (collapsed sidebar items) — or when the bubble carries more than one
   * line. Hover + keyboard focus reveal it the same way, but a plain mouse click
   * does not stick it open.
   */
  floating?: boolean
  /**
   * Hide the bubble without unmounting anything. Use it while the trigger
   * has something of its own open (a popconfirm) that the bubble would sit
   * under — an empty `text` would do the same job less well, because it
   * swaps the wrapper for a fragment and remounts the trigger's subtree.
   */
  disabled?: boolean
}

type Side = NonNullable<TooltipProps['side']>

const POS: Record<Side, string> = {
  top: 'bottom-full left-1/2 mb-1.5 -translate-x-1/2',
  bottom: 'left-1/2 top-full mt-1.5 -translate-x-1/2',
  left: 'right-full top-1/2 mr-1.5 -translate-y-1/2',
  right: 'left-full top-1/2 ml-1.5 -translate-y-1/2',
}

/** Gap between the trigger edge and the floating bubble */
const GAP = 6

interface Anchor {
  top: number
  left: number
  transform: string
}

/** Fixed-position coordinates for one bubble placement */
function floatingPos(rect: DOMRect, side: Side): Anchor {
  switch (side) {
    case 'right':
      return { top: rect.top + rect.height / 2, left: rect.right + GAP, transform: 'translateY(-50%)' }
    case 'left':
      return {
        top: rect.top + rect.height / 2,
        left: rect.left - GAP,
        transform: 'translate(-100%, -50%)',
      }
    case 'bottom':
      return { top: rect.bottom + GAP, left: rect.left + rect.width / 2, transform: 'translateX(-50%)' }
    default:
      return { top: rect.top - GAP, left: rect.left + rect.width / 2, transform: 'translate(-50%, -100%)' }
  }
}

const BUBBLE =
  'pointer-events-none whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground shadow-md'

/*
 * The CSS bubble fades in and out on `opacity`, and `display` is transitioned
 * discretely so it only drops back to `none` once the fade-out is over — without
 * that the bubble would stay fully visible for the whole duration and then snap
 * off. `starting` is Tailwind's `@starting-style` variant: a bubble that has just
 * stopped being `display: none` starts from transparent. That starting value is
 * marked important on purpose — the hovered `opacity-100` is a more specific
 * selector and would otherwise set the starting value to 1, leaving no fade-in.
 */
const BUBBLE_FADE =
  'opacity-0 transition-[opacity,display] transition-discrete duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] starting:opacity-0! group-hover/tip:opacity-100 group-has-[:focus-visible]/tip:opacity-100'

/** A floating bubble waits this long, so a pointer gliding across a row does not flash a label under every control. */
const SHOW_DELAY_MS = 120
/** …unless another floating bubble has just closed: moving on along a toolbar then shows the next one at once. */
const WARM_WINDOW_MS = 300
let lastHiddenAt = 0

const FADE = { duration: 0.15, ease: EASE_OUT } as const
const EXIT = { duration: 0.1, ease: EASE_OUT } as const
/** The floating bubble covers these last few pixels out of the edge that faces the trigger. */
const RISE: Record<Side, { x: number; y: number }> = {
  top: { x: 0, y: 4 },
  bottom: { x: 0, y: -4 },
  left: { x: 4, y: 0 },
  right: { x: -4, y: 0 },
}
const ORIGIN: Record<Side, string> = {
  top: 'bottom center',
  bottom: 'top center',
  left: 'right center',
  right: 'left center',
}

/**
 * Themed hover tooltip replacing the native `title` attribute app-wide — the
 * only tooltip: the motion one that used to sit in `beui/` is this file's
 * `floating` variant.
 *
 * Default is a CSS bubble (group-hover + focus-visible): no JS timing, keyboard
 * focus reveals the same text, a mouse click does not stick it open. `floating`
 * portals the bubble instead and shows it after a short delay — see
 * {@link TooltipProps.floating}.
 */
export function Tooltip({ text, side = 'top', children, className, bubbleClassName, floating, disabled = false }: TooltipProps) {
  if (text == null || text === '' || text === false) return <>{children}</>
  if (floating) {
    return (
      <FloatingTooltip text={text} side={side} className={className} bubbleClassName={bubbleClassName} disabled={disabled}>
        {children}
      </FloatingTooltip>
    )
  }
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      {!disabled && (
        <span
          role="tooltip"
          className={cn(
            'pointer-events-none absolute z-50 hidden whitespace-nowrap rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground shadow-md group-hover/tip:block group-has-[:focus-visible]/tip:block',
            BUBBLE_FADE,
            POS[side],
            bubbleClassName,
          )}
        >
          {text}
        </span>
      )}
    </span>
  )
}

function FloatingTooltip({
  text,
  side = 'top',
  children,
  className,
  bubbleClassName,
  disabled = false,
}: Omit<TooltipProps, 'floating'>) {
  const reduce = useReducedMotion()
  // Where the bubble goes. Kept after it closes, so the exit has somewhere to play.
  const [anchor, setAnchor] = useState<Anchor | null>(null)
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const hide = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    if (open) lastHiddenAt = Date.now()
    setOpen(false)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  // `disabled` while the bubble is up closes it. Unlike a leave, this does not warm the
  // next bubble: the trigger did not get left for another control, something opened on it.
  useEffect(() => {
    if (!disabled) return
    clearTimeout(timer.current)
    timer.current = undefined
    setOpen(false)
  }, [disabled])

  const show = (el: HTMLElement) => {
    if (disabled) return
    const next = floatingPos(el.getBoundingClientRect(), side)
    const place = () => {
      setAnchor(next)
      setOpen(true)
    }
    clearTimeout(timer.current)
    if (Date.now() - lastHiddenAt < WARM_WINDOW_MS) {
      place()
      return
    }
    timer.current = setTimeout(place, SHOW_DELAY_MS)
  }

  return (
    <span
      className={cn('inline-flex', className)}
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => {
        // Same focus-visible rule as the CSS variant: a mouse click leaves
        // focus behind and must not stick the bubble open after navigation.
        // The focused element is the trigger inside, not this wrapper.
        if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) show(e.currentTarget)
      }}
      onBlur={hide}
    >
      {children}
      {anchor !== null &&
        createPortal(
          // The portal and AnimatePresence outlive the bubble: taken down with it,
          // the exit below would never run.
          <AnimatePresence>
            {open && (
              <div
                key="bubble"
                className="pointer-events-none fixed z-[100]"
                style={{ top: anchor.top, left: anchor.left, transform: anchor.transform }}
              >
                <motion.div
                  role="tooltip"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, ...RISE[side] }}
                  animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                  // Back the way it came: a touch smaller, toward the edge it rose from.
                  exit={
                    reduce
                      ? { opacity: 0, transition: EXIT }
                      : { opacity: 0, scale: 0.97, ...RISE[side], transition: EXIT }
                  }
                  transition={FADE}
                  style={{ transformOrigin: ORIGIN[side] }}
                  className={cn(BUBBLE, bubbleClassName)}
                >
                  {text}
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </span>
  )
}
