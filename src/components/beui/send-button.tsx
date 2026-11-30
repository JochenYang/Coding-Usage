import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  type Transition,
  useReducedMotion,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { EASE_IN_OUT, EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/cn'
import { getAudioContext, successSound } from '@/lib/sound'

export type SendButtonState = 'idle' | 'sending' | 'sent'

type Phase = SendButtonState

// Ported from beui.dev/micro-interactions/send-button. The paper-plane flight,
// contrail, bouncing dots and check are kept; the TextMorph label is dropped
// (the visible label crossfades with the phase instead), the sent chime goes
// through `lib/sound` (gated by the app-wide switch) instead of beui's
// SoundProvider, and the pill is retokenised for this app's secondary test action.
const SPRING_PRESS = { type: 'spring', stiffness: 500, damping: 30, mass: 0.6 } as const
const SPRING_SWAP = { type: 'spring', stiffness: 460, damping: 30, mass: 0.55 } as const

// Sending shows at least this long, so the flight always reads.
const SENDING_MS = 1000
const SENT_MS = 1800

const EXIT = { duration: 0.14, ease: EASE_OUT } as const
const FADE = { duration: 0.16, ease: EASE_OUT } as const
const DRAW = { duration: 0.28, ease: EASE_OUT, delay: 0.08 } as const
// A short wind-up back and down, then away. The second half accelerates, so it
// uses the built-in easeIn rather than the entrance curve.
const LAUNCH: Transition = {
  duration: 0.55,
  times: [0, 0.22, 1],
  ease: [EASE_OUT, 'easeIn'],
}
// The contrail starts as the plane leaves the wind-up and accelerates with
// it, then erases from its tail.
const TRAIL: Transition = {
  duration: 0.8,
  times: [0, 0.5, 1],
  ease: ['easeIn', EASE_OUT],
  delay: 0.14,
}
// The dots bounce in a wave while it sends.
const BOUNCE = {
  duration: 0.6,
  ease: EASE_IN_OUT,
  repeat: Number.POSITIVE_INFINITY,
  repeatDelay: 0.1,
} as const
const DOTS = [0, 1, 2]

export interface SendButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'onChange'> {
  /** Runs the send. Return a promise to keep Sending up until it settles. */
  onSend?: () => unknown
  /**
   * Controlled phase from the call site's test state. When set, clicks still
   * call `onSend`, and the parent (not an internal timer) decides when the
   * send has finished.
   */
  state?: SendButtonState
  /** Visible label while idle. */
  label: string
  /** Visible label while sending. */
  sendingLabel: string
  /** Visible label while sent. Fall back to `label` when omitted. */
  sentLabel?: string
  /** Size classes for the icon slot. Default: h-3.5 w-3.5 */
  iconClassName?: string
}

/**
 * A send that you can watch go. The paper plane winds up and takes off through
 * the top right of the pill, drawing a contrail that erases from its tail;
 * three dots bounce while it sends; a check pops in for Sent; then the plane
 * flies back in from the bottom left, as if it had looped around.
 */
export function SendButton({
  onSend,
  state,
  label,
  sendingLabel,
  sentLabel,
  iconClassName,
  className,
  onClick,
  disabled,
  ...rest
}: SendButtonProps) {
  const reduce = Boolean(useReducedMotion())
  const controlled = state !== undefined
  const [phase, setPhase] = useState<Phase>('idle')
  // Counts sends, so each one replays the contrail.
  const [flights, setFlights] = useState(0)
  const sendingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const previousState = useRef<SendButtonState | undefined>(state)

  // Follow a controlled parent. Only the transition into `sent` starts the
  // check, so a parent that keeps `ok` set does not replay it after the button
  // has settled back to idle; editing the fields sends the state back to idle.
  useEffect(() => {
    if (state === undefined) return
    const previous = previousState.current
    previousState.current = state
    if (state === 'sending') {
      setPhase('sending')
      return
    }
    if (state === 'sent') {
      if (previous !== 'sent') setPhase('sent')
      return
    }
    setPhase('idle')
  }, [state])

  useEffect(() => {
    if (phase !== 'sent') return
    // Covers both the controlled and the self-timed path. Gated by the
    // app-wide sound switch inside `play()`.
    successSound.play()
    const id = setTimeout(() => setPhase('idle'), SENT_MS)
    return () => clearTimeout(id)
  }, [phase])

  useEffect(() => () => clearTimeout(sendingTimer.current), [])

  const send = async () => {
    setFlights((count) => count + 1)
    if (controlled) {
      // The parent owns `state`; its sending/sent values drive the animation.
      // Only a rejected send falls back here, so a broken bridge does not
      // leave the button spinning on its own.
      try {
        await onSend?.()
      } catch {
        setPhase('idle')
      }
      return
    }
    setPhase('sending')
    const started = Date.now()
    try {
      await onSend?.()
    } catch {
      setPhase('idle')
      return
    }
    const wait = Math.max(0, SENDING_MS - (Date.now() - started))
    sendingTimer.current = setTimeout(() => setPhase('sent'), wait)
  }

  const instant = { duration: 0 }
  const fadeOnly = {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0, transition: EXIT },
  }
  const shownLabel = phase === 'idle' ? label : phase === 'sending' ? sendingLabel : (sentLabel ?? label)

  return (
    <motion.button
      type="button"
      aria-busy={phase === 'sending' || undefined}
      aria-disabled={phase !== 'idle' || undefined}
      whileTap={reduce || phase !== 'idle' ? undefined : { scale: 0.95 }}
      transition={SPRING_PRESS}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || phase !== 'idle') return
        // Create/resume the audio context inside the gesture, so the
        // completion sound is allowed to play (when enabled).
        getAudioContext()
        void send()
      }}
      disabled={disabled || phase === 'sending'}
      className={cn(
        // The pill clips the plane, so it leaves and returns through the edge.
        'relative inline-flex items-center gap-1 overflow-hidden rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
        'disabled:pointer-events-none disabled:opacity-60',
        phase === 'sent'
          ? 'border-success/40 bg-success/10 text-online-text'
          : 'border-border bg-card text-foreground hover:bg-muted',
        className,
      )}
      {...rest}
    >
      <span
        className={cn(
          'relative inline-flex shrink-0',
          iconClassName ?? 'h-3.5 w-3.5',
        )}
      >
        {/* The contrail, from the plane's tail up and out of the pill. */}
        {flights > 0 && !reduce ? (
          <svg
            key={flights}
            viewBox="0 0 40 40"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 overflow-visible"
          >
            <motion.path
              d="M14 26 Q 22 22 40 4"
              initial={{ pathLength: 0, pathOffset: 0, opacity: 0.5 }}
              animate={{ pathLength: [0, 1, 1], pathOffset: [0, 0, 1], opacity: [0.5, 0.5, 0] }}
              transition={TRAIL}
            />
          </svg>
        ) : null}
        <AnimatePresence initial={false}>
          {phase === 'idle' ? (
            <motion.svg
              key="plane"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="absolute inset-0 size-full"
              // Comes back in from the bottom left, as if it had looped around.
              initial={reduce ? { opacity: 0 } : { x: -18, y: 18, opacity: 0 }}
              animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              exit={
                reduce
                  ? { opacity: 0, transition: EXIT }
                  : {
                      x: [0, -2, 30],
                      y: [0, 2, -30],
                      rotate: [0, -12, 0],
                      opacity: [1, 1, 0],
                      transition: LAUNCH,
                    }
              }
              transition={reduce ? FADE : { ...SPRING_SWAP, opacity: FADE }}
            >
              <path d="M21 3L10.5 13.5" />
              <path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
            </motion.svg>
          ) : phase === 'sending' ? (
            <motion.span
              key="dots"
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center gap-[2px]"
              {...fadeOnly}
              // Waits for the plane to clear the pill.
              transition={{ ...FADE, delay: reduce ? 0 : 0.32 }}
            >
              {DOTS.map((dot) => (
                <motion.span
                  key={dot}
                  className="size-[3px] rounded-full bg-current"
                  animate={reduce ? undefined : { y: [0, -3, 0] }}
                  transition={{ ...BOUNCE, delay: 0.32 + dot * 0.12 }}
                />
              ))}
            </motion.span>
          ) : (
            <motion.svg
              key="check"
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
                transition={reduce ? instant : DRAW}
              />
            </motion.svg>
          )}
        </AnimatePresence>
      </span>
      <span className="whitespace-nowrap">{shownLabel}</span>
    </motion.button>
  )
}
