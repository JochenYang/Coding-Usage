import {
  AnimatePresence,
  type AnimationPlaybackControls,
  animate,
  type HTMLMotionProps,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { EASE_IN_OUT, EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/cn'
import { getAudioContext, refreshSound } from '@/lib/sound'

type Phase = 'idle' | 'refreshing' | 'settling' | 'updated'

// Ported from beui.dev/micro-interactions/refresh-button. This app's toolbar
// refresh is icon-only, so the TextMorph label is dropped; the Tooltip and
// aria-label stay at the call site. The completion chime goes through
// `lib/sound` (gated by the app-wide switch; `sound={false}` on a second
// button bound to the same busy flag) instead of beui's SoundProvider. Springs
// stay local to this gesture (DESIGN_SYSTEM §7).
const SPRING_PRESS = { type: 'spring', stiffness: 500, damping: 30, mass: 0.6 } as const

// Spins at least this long, so a quick refresh still reads as one.
const REFRESHING_MS = 1100
const UPDATED_MS = 1600

const EXIT = { duration: 0.14, ease: EASE_OUT } as const
const FADE = { duration: 0.16, ease: EASE_OUT } as const
const DRAW = { duration: 0.28, ease: EASE_OUT, delay: 0.06 } as const
// A short pull back before it goes, like winding a cord.
const WIND = { angle: -40, duration: 0.18 } as const
// The first turn speeds up from rest. beui uses its own EASE_IN here; the
// project keeps easing curves in one authority, so this one step is linear.
const SPIN_UP = { duration: 0.5, ease: 'linear' } as const
const TURN_SECONDS = 0.6
// The spin coasts to a stop and lands upright.
const SETTLE = { duration: 0.65, ease: EASE_OUT } as const
// While it works the arc breathes, long and short, like a spinner.
const BREATHE = {
  duration: 1.1,
  ease: EASE_IN_OUT,
  repeat: Number.POSITIVE_INFINITY,
} as const

export interface RefreshButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'onChange'> {
  /** Runs the refresh. Return a promise to keep spinning until it settles. */
  onRefresh?: () => unknown
  /**
   * Controlled busy state (the call site's own "refreshing" flag). When set,
   * the button spins while true and settles when it falls; clicks still call
   * `onRefresh`, but the phase is owned by the caller.
   */
  busy?: boolean
  /** Size classes for the icon slot. Default: h-4 w-4 */
  iconClassName?: string
  /**
   * Play the completion sound (default true). Turn off on a second button
   * bound to the same busy flag as another — two instances settle in the same
   * commit and would play the same sound twice.
   */
  sound?: boolean
}

/**
 * A refresh that finishes cleanly. Pressing winds the arrows back, then they
 * spin up from rest; while it works the arrowhead tucks away and the arc
 * breathes like a spinner. On finish the spin coasts to land upright, the arc
 * closes and the arrowhead clicks back in, then a check takes over, with a
 * short chime when sounds are enabled.
 */
export function RefreshButton({
  onRefresh,
  busy,
  iconClassName,
  sound = true,
  className,
  onClick,
  disabled,
  ...rest
}: RefreshButtonProps) {
  const reduce = Boolean(useReducedMotion())
  const controlled = busy !== undefined
  const [phase, setPhase] = useState<Phase>(busy ? 'refreshing' : 'idle')
  const rotate = useMotionValue(0)
  const spin = useRef<AnimationPlaybackControls | null>(null)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const wasBusy = useRef(busy ?? false)

  // Follow the caller's flag. A falling edge after a refresh coasts to rest
  // instead of stopping dead; a rising edge starts the spin again.
  useEffect(() => {
    if (!controlled) return
    const was = wasBusy.current
    wasBusy.current = busy
    if (busy) {
      setPhase('refreshing')
      return
    }
    if (was) setPhase((current) => (current === 'refreshing' ? 'settling' : current))
  }, [busy, controlled])

  // Driven from the phase, so a parent re-render never restarts the spin.
  useEffect(() => {
    if (phase === 'refreshing' && !reduce) {
      let cancelled = false
      // A re-trigger during the ✓ (`rotate` parked at 720° or more after the
      // coast) would otherwise wind back through every accumulated turn.
      rotate.set(rotate.get() % 360)
      const run = async () => {
        spin.current = animate(rotate, WIND.angle, { duration: WIND.duration, ease: EASE_OUT })
        await spin.current
        if (cancelled) return
        spin.current = animate(rotate, 360, SPIN_UP)
        await spin.current
        if (cancelled) return
        spin.current = animate(rotate, [360, 720], {
          duration: TURN_SECONDS,
          ease: 'linear',
          repeat: Number.POSITIVE_INFINITY,
        })
      }
      void run()
      return () => {
        cancelled = true
        spin.current?.stop()
      }
    }
    if (phase === 'settling') {
      if (reduce) {
        setPhase('updated')
        return
      }
      // At least half a turn more, so the stop always reads as coasting.
      const target = Math.ceil((rotate.get() + 180) / 360) * 360
      const controls = animate(rotate, target, SETTLE)
      controls.then(() => setPhase('updated'))
      return () => controls.stop()
    }
    if (phase === 'updated') {
      // The ✓ is also the cue that the data landed; sounds are gated by the
      // app-wide switch inside `play()` (off unless opted in). The mount-time
      // refresh cycle counts too, so enabling sounds means one chime on the
      // next launch — the same "a batch is a batch" rule the alert island uses.
      if (sound) refreshSound.play()
      const id = setTimeout(() => {
        rotate.set(0)
        setPhase('idle')
      }, UPDATED_MS)
      return () => clearTimeout(id)
    }
  }, [phase, reduce, rotate])

  useEffect(() => () => clearTimeout(settleTimer.current), [])

  const refresh = async () => {
    if (controlled) {
      // The caller's busy flag drives the animation; this await only keeps a
      // rejected refresh from surfacing as an unhandled rejection.
      try {
        await onRefresh?.()
      } catch {
        // The caller owns the busy flag and any error surface.
      }
      return
    }
    setPhase('refreshing')
    const started = Date.now()
    try {
      await onRefresh?.()
    } catch {
      // Land the icon upright; the spin stopped wherever the rejection left it.
      rotate.set(0)
      setPhase('idle')
      return
    }
    const wait = Math.max(0, REFRESHING_MS - (Date.now() - started))
    settleTimer.current = setTimeout(() => setPhase('settling'), wait)
  }

  const working = phase === 'refreshing' && !reduce
  const busyNow = Boolean(busy) || phase === 'refreshing' || phase === 'settling'

  return (
    <motion.button
      type="button"
      aria-busy={busyNow || undefined}
      // Matches `disabled` exactly. The ✓ that lingers after a refresh
      // (`updated`) is a readout, not a lock: the button stays live so a
      // second click restarts at once instead of being swallowed.
      aria-disabled={busyNow || undefined}
      whileTap={reduce || busyNow ? undefined : { scale: 0.95 }}
      transition={SPRING_PRESS}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || busyNow) return
        // Create/resume the audio context inside the gesture, so the
        // completion sound is allowed to play (when enabled).
        getAudioContext()
        void refresh()
      }}
      disabled={disabled || busyNow}
      className={cn(
        'relative inline-flex items-center justify-center transition-colors duration-200',
        'hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <span
        className={cn(
          'relative inline-flex shrink-0',
          iconClassName ?? 'h-4 w-4',
          phase === 'updated' && 'text-online-text',
        )}
      >
        <AnimatePresence initial={false}>
          {phase === 'updated' ? (
            <motion.svg
              key="updated"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-full"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT }}
              transition={reduce ? FADE : { scale: SPRING_PRESS, opacity: FADE }}
            >
              <motion.path
                d="M4.5 12.5l5 5L19.5 7"
                initial={{ pathLength: reduce ? 1 : 0 }}
                animate={{ pathLength: 1 }}
                transition={reduce ? { duration: 0 } : DRAW}
              />
            </motion.svg>
          ) : (
            <motion.svg
              key="arrows"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-full"
              style={{ rotate }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? { opacity: 0, transition: EXIT } : { opacity: 0, scale: 0.6, transition: EXIT }}
              transition={reduce ? FADE : { scale: SPRING_PRESS, opacity: FADE }}
            >
              <motion.path
                d="M21 12a9 9 0 1 1-2.64-6.36L21 8"
                initial={false}
                animate={working ? { pathLength: [0.9, 0.3, 0.9] } : { pathLength: 1 }}
                transition={
                  working
                    ? { ...BREATHE, delay: WIND.duration }
                    : { duration: 0.3, ease: EASE_OUT }
                }
              />
              {/* The arrowhead tucks away while it spins and clicks back in at the end. */}
              <motion.path
                d="M21 3v5h-5"
                style={{ transformBox: 'fill-box', originX: 1, originY: 1 }}
                initial={false}
                animate={working ? { opacity: 0, scale: 0.4 } : { opacity: 1, scale: 1 }}
                transition={
                  working
                    ? { duration: 0.14, ease: EASE_OUT, delay: WIND.duration }
                    : { scale: { ...SPRING_PRESS, delay: 0.3 }, opacity: { ...FADE, delay: 0.3 } }
                }
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  )
}
