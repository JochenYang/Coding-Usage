import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  type Transition,
  useAnimationControls,
  useReducedMotion,
} from 'motion/react'
import { forwardRef, useEffect, useState } from 'react'
import { DigitSwap } from '@/components/beui/digit-swap'
import { EASE_OUT, PRESS_SPRING } from '@/lib/ease'
import { cn } from '@/lib/cn'

export interface NotificationBellProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'onChange'> {
  /** Unread count. The badge is hidden at 0. */
  count: number
  /** Counts above this show as "9+". Default: 9 */
  max?: number
  /** Size classes for the bell. Default: h-4 w-4 */
  iconClassName?: string
}

// Ported from beui.dev/micro-interactions/notification-bell. This app's bell
// lives in the TopBar: the caller owns the click (jump to alerts), the hover
// preview and the "preview counts as read" write, so the bell only renders the
// icon, the swing and the badge. Sound, click-to-clear and the nod are not used
// here.

// A bell's swing: wide at first, each pass a little smaller, settling at rest.
const SWING = [0, 18, -14, 10, -6, 3, 0]
// The clapper lags the bell, so it swings the other way.
const CLAPPER = [0, -2.5, 2.2, -1.4, 0.8, 0]
const RING = { duration: 0.8, ease: EASE_OUT } as const
// A later notification bumps the badge that is already there.
const BUMP = { duration: 0.32, ease: EASE_OUT } as const
// Ring waves pulse out on both sides as it swings.
const WAVE: Transition = { duration: 0.6, ease: EASE_OUT, times: [0, 0.35, 1] }
const EXIT = { duration: 0.18, ease: EASE_OUT } as const

/**
 * A bell for unread notifications. When the count rises the bell swings from
 * its top, the clapper lags behind and ring waves pulse out; the badge pops in
 * from the bell's shoulder, or bumps and rolls its count if it is already
 * showing. Clicking does whatever the caller wires up (here: open alerts).
 */
export const NotificationBell = forwardRef<HTMLButtonElement, NotificationBellProps>(
  function NotificationBell({ count, max = 9, iconClassName, className, ...rest }, ref) {
    const reduce = Boolean(useReducedMotion())

    // React to every rise of count, whoever made it. Detected during render, so
    // the motion starts in the same commit as the new number. A decrease (the
    // preview marking alerts read) is not a gesture of its own.
    const [seen, setSeen] = useState(count)
    const [rings, setRings] = useState(0)
    const [bumps, setBumps] = useState(0)
    if (seen !== count) {
      if (count > seen) {
        setRings((value) => value + 1)
        if (seen > 0) setBumps((value) => value + 1)
      }
      setSeen(count)
    }

    // Controls, not imperative animate(), so the components' own origins
    // (the bell's top) apply to the swing.
    const bell = useAnimationControls()
    const clapper = useAnimationControls()
    const badge = useAnimationControls()

    useEffect(() => {
      if (rings === 0 || reduce) return
      bell.start({ rotate: SWING, transition: RING })
      clapper.start({ x: CLAPPER, transition: RING })
      return () => {
        bell.stop()
        clapper.stop()
      }
    }, [rings, reduce, bell, clapper])

    useEffect(() => {
      if (bumps === 0 || reduce) return
      badge.start({ scale: [1, 1.25, 1], transition: BUMP })
      return () => badge.stop()
    }, [bumps, reduce, badge])

    const shown = count > max ? `${max}+` : String(count)

    return (
      <motion.button
        ref={ref}
        type="button"
        // Press feedback is this button's own `whileTap` spring; the global CSS press rule would fight it.
        data-no-press
        whileTap={reduce ? undefined : { scale: 0.95 }}
        transition={PRESS_SPRING}
        className={cn(
          'relative inline-flex items-center justify-center text-foreground transition-colors',
          'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
          'disabled:pointer-events-none disabled:opacity-50',
          className,
        )}
        {...rest}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={cn('overflow-visible', iconClassName ?? 'h-4 w-4')}
        >
          {/* The bell hangs from the middle of its top edge, so it swings from there. */}
          <motion.g
            animate={bell}
            style={{ transformBox: 'fill-box', originX: 0.5, originY: 0 }}
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <motion.path animate={clapper} d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </motion.g>
          {/* Ring waves, one each side, pulsing out as it swings. */}
          {rings > 0 && !reduce ? (
            <g key={rings}>
              <motion.path
                d="M3.5 3.5A9 9 0 0 0 1.5 9"
                initial={{ pathLength: 0, opacity: 0, x: 0 }}
                animate={{ pathLength: 1, opacity: [0, 0.8, 0], x: -1.5 }}
                transition={{ ...WAVE, pathLength: { duration: 0.3, ease: EASE_OUT } }}
              />
              <motion.path
                d="M20.5 3.5A9 9 0 0 1 22.5 9"
                initial={{ pathLength: 0, opacity: 0, x: 0 }}
                animate={{ pathLength: 1, opacity: [0, 0.8, 0], x: 1.5 }}
                transition={{ ...WAVE, pathLength: { duration: 0.3, ease: EASE_OUT } }}
              />
            </g>
          ) : null}
        </svg>
        <AnimatePresence initial={false}>
          {count > 0 ? (
            <motion.span
              key="badge"
              aria-hidden="true"
              // Sized for a 16 px bell in the top bar: beui's 18 px badge is
              // cut for a 24 px icon and covered most of this one.
              className="absolute -top-1 -right-1.5 origin-bottom-left"
              // Pops out of the bell's shoulder, and shrinks back into it when read.
              // From 0.6, never 0: a badge that appears from nothing reads as a glitch.
              initial={reduce ? { opacity: 0 } : { scale: 0.6, x: -6, y: 6, opacity: 0 }}
              animate={{ scale: 1, x: 0, y: 0, opacity: 1 }}
              exit={
                reduce
                  ? { opacity: 0, transition: EXIT }
                  : { scale: 0.6, x: -6, y: 6, opacity: 0, transition: EXIT }
              }
              transition={{ ...PRESS_SPRING, opacity: { duration: 0.12, ease: EASE_OUT } }}
            >
              <motion.span
                animate={badge}
                className="inline-flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-warning px-0.5 text-[10px] leading-none font-medium text-white tabular-nums ring-[1.5px] ring-background"
              >
                <DigitSwap value={shown} direction="up" />
              </motion.span>
            </motion.span>
          ) : null}
        </AnimatePresence>
      </motion.button>
    )
  },
)
