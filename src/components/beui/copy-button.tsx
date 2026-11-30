import { Copy } from 'lucide-react'
import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  useReducedMotion,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { copySound, getAudioContext } from '@/lib/sound'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/cn'

// Ported from beui.dev/micro-interactions/copy-button. Springs stay local to
// this gesture (DESIGN_SYSTEM §7); the label variant is not needed here, so
// the button is icon-only. The completion chime goes through `lib/sound`
// (gated by the app-wide switch) instead of beui's SoundProvider.
const SPRING_PRESS = { type: 'spring', stiffness: 500, damping: 30, mass: 0.6 } as const
const SPRING_SWAP = { type: 'spring', stiffness: 460, damping: 30, mass: 0.55 } as const

const EXIT = { duration: 0.12, ease: EASE_OUT } as const
// Faces fade in fast so the swap never shows an empty slot.
const FADE_IN = { duration: 0.12, ease: EASE_OUT } as const
// The check's stroke draws a beat after it starts to appear.
const DRAW = { duration: 0.28, ease: EASE_OUT, delay: 0.06 } as const

// In from a little smaller and blurred, out the same way, so the change
// reads as one gesture in both directions.
const ICON_VARIANTS = {
  enter: (reduce: boolean) => ({
    opacity: 0,
    scale: reduce ? 1 : 0.5,
    filter: reduce ? 'blur(0px)' : 'blur(4px)',
  }),
  center: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  exit: (reduce: boolean) => ({
    opacity: 0,
    scale: reduce ? 1 : 0.5,
    filter: reduce ? 'blur(0px)' : 'blur(4px)',
    transition: EXIT,
  }),
}

export interface CopyButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'children' | 'value' | 'onCopy'> {
  /** Text to copy, or a function that returns it at click time. */
  value: string | (() => string)
  /** Accessible name for the icon-only button. */
  label: string
  /** Announced after the text reaches the clipboard. */
  copiedLabel?: string
  /** Called with the copied text after it reaches the clipboard. */
  onCopy?: (value: string) => void
  /** How long the copied state holds, in milliseconds. */
  timeout?: number
}

/**
 * Copies text and confirms it in place: the copy icon blurs away, a check
 * scales in and draws its stroke, and the button tints before settling back.
 *
 * Adapted for this repo: icon-only (the surrounding UI supplies the visible
 * wording), project accent tokens instead of beui's primary fill, and the
 * copied chime from `lib/sound` on success. A failed clipboard write leaves
 * the button unchanged and silent.
 */
export function CopyButton({
  value,
  label,
  copiedLabel,
  onCopy,
  timeout = 1600,
  className,
  onClick,
  ...rest
}: CopyButtonProps) {
  const reduce = Boolean(useReducedMotion())
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <>
      <motion.button
        type="button"
        aria-label={label}
        whileTap={reduce ? undefined : { scale: 0.95 }}
        transition={SPRING_PRESS}
        onClick={async (event) => {
          onClick?.(event)
          if (event.defaultPrevented) return
          // Create/resume the audio context inside the gesture, so the
          // completion sound below is allowed to play (when enabled).
          getAudioContext()
          const text = typeof value === 'function' ? value() : value
          try {
            await navigator.clipboard.writeText(text)
          } catch {
            return
          }
          setCopied(true)
          copySound.play()
          onCopy?.(text)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => setCopied(false), timeout)
        }}
        className={cn(
          'inline-flex h-5 min-w-6 items-center justify-center rounded border px-1 text-muted-foreground transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
          'disabled:pointer-events-none disabled:opacity-50',
          copied
            ? 'border-success/40 bg-success/10 text-online-text'
            : 'border-border hover:bg-muted hover:text-foreground',
          className,
        )}
        {...rest}
      >
        <span aria-hidden="true" className="relative inline-flex size-3 shrink-0 items-center justify-center">
          <AnimatePresence initial={false} custom={reduce}>
            <motion.span
              key={copied ? 'check' : 'copy'}
              custom={reduce}
              variants={ICON_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ ...SPRING_SWAP, opacity: FADE_IN }}
              className="absolute inset-0 inline-flex items-center justify-center"
            >
              {copied ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="size-3"
                >
                  <motion.path
                    d="M4.5 12.5l5 5L19.5 7"
                    initial={{ pathLength: reduce ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={reduce ? { duration: 0 } : DRAW}
                  />
                </svg>
              ) : (
                <Copy className="size-3" />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
      </motion.button>
      {/* Outside the button, so the announcement never joins its name. */}
      <span aria-live="polite" className="sr-only">
        {copied ? (copiedLabel ?? '') : ''}
      </span>
    </>
  )
}
