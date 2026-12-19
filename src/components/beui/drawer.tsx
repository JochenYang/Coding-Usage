import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { EASE_OUT } from '@/lib/ease'
import { cn } from '@/lib/cn'
import { claimDismissScope, isTopDismissScope } from '@/lib/hooks/use-dismiss'
import { useFocusTrap } from '@/lib/hooks/use-focus-trap'
import { lockPageScroll } from '@/lib/scroll-lock'
import { ExitingInert, ExitingProvider } from './exiting-inert'

/**
 * Simplified drawer: modeled on beui.dev/components/motion/drawer, with the
 * PresenceGate dependency removed. AnimatePresence drives both the backdrop
 * and the panel in/out together; Escape closes automatically — unless an
 * overlay opened over the drawer (a select, a popover, a popconfirm) is the
 * one that takes it, so Escape peels one layer at a time; the page's scroll
 * container is locked while open, and keyboard focus stays inside the panel and
 * returns to whatever opened it.
 *
 * Animation timing (avoids the "blink-and-miss-it" look):
 *   backdrop: immediate 200ms ease-out fade-in
 *   panel:    springs in from 100% off the side of the screen (right by
 *             default) as soon as it is clicked — it is the answer to a click,
 *             so nothing is held back — and has settled about 300ms later
 *             spring stiffness:420 / damping:35 / mass:0.9, a trace of overshoot
 *             (under 1px on a 560px panel) that reads as weight, not bounce
 *   exit:     backdrop and panel leave together; the slide-out is a touch
 *             quicker and crisper than the slide-in (gone in about 350ms)
 *   reduced motion: both directions are a 200ms fade, no movement
 */
export interface DrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  side?: 'left' | 'right'
  children: ReactNode
  className?: string
  backdropClassName?: string
  ariaLabel?: string
  dismissable?: boolean
  /** Called once the exit animation has finished and the panel is gone */
  onExitComplete?: () => void
  /**
   * Viewport y of the element the drawer opens from (the list row that was
   * clicked). The panel then scales out of that row's centre as it slides in,
   * and shrinks back toward it on close, instead of treating the whole screen
   * edge as its origin. Undefined: the panel's own top edge.
   */
  originY?: number
}

const PANEL_SPRING = { type: 'spring', stiffness: 420, damping: 35, mass: 0.9 } as const
/** Exit spring: quicker and crisper than entry, with no tail left to linger */
const EXIT_SPRING = { type: 'spring', stiffness: 500, damping: 40, mass: 0.9 } as const

export function Drawer({
  open,
  onOpenChange,
  side = 'right',
  children,
  className,
  backdropClassName,
  ariaLabel,
  dismissable = true,
  onExitComplete,
  originY,
}: DrawerProps) {
  const reduce = useReducedMotion()
  const offscreen = side === 'right' ? '100%' : '-100%'
  // Scale from the triggering row's height so the panel visibly "comes out"
  // of it; 0.92 keeps the content's distortion brief and mild.
  const originScaleY = 0.92
  const panelRef = useRef<HTMLElement>(null)
  // The latest callback without re-running the effect below: re-running it
  // would release and re-claim the layer, moving the drawer above a select or
  // confirm dialog that opened after it and letting Escape close the wrong one.
  const onOpenChangeRef = useRef(onOpenChange)
  useLayoutEffect(() => {
    onOpenChangeRef.current = onOpenChange
  })

  useFocusTrap(panelRef, open)

  useEffect(() => {
    if (!open) return
    // Claim this layer so an overlay opened over the drawer takes Escape
    // first, and so a second drawer underneath stands down.
    const inside = (target: Element) => Boolean(panelRef.current?.contains(target))
    const release = claimDismissScope(inside)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopDismissScope(inside)) onOpenChangeRef.current(false)
    }
    window.addEventListener('keydown', onKey)
    const unlock = lockPageScroll()
    return () => {
      window.removeEventListener('keydown', onKey)
      release()
      unlock()
    }
  }, [open])

  return (
    <ExitingProvider exiting={!open}>
      <AnimatePresence onExitComplete={onExitComplete}>
        {open ? (
          <>
            <motion.button
              key="backdrop"
              type="button"
              aria-label="Close"
              // A click target only: focus belongs inside the panel, and Escape
              // or the panel's own controls are how a keyboard user closes it.
              tabIndex={-1}
              // Full-bleed: the global button press feedback would shrink the
              // scrim and uncover the page around its edges while it is clicked.
              data-no-press
              onClick={() => dismissable && onOpenChange(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className={cn(
                'fixed inset-0 z-40 h-full w-full cursor-default bg-black/40 backdrop-blur-sm',
                backdropClassName,
              )}
            />
            <motion.aside
              key="panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              initial={reduce ? { opacity: 0 } : { x: offscreen, scaleY: originScaleY }}
              animate={
                reduce
                  ? { opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }
                  : { x: 0, scaleY: 1, transition: PANEL_SPRING }
              }
              exit={
                reduce
                  ? { opacity: 0, transition: { duration: 0.2, ease: EASE_OUT } }
                  : { x: offscreen, scaleY: originScaleY, transition: EXIT_SPRING }
              }
              style={{ transformOrigin: `${side === 'right' ? '100%' : '0%'} ${originY ?? 0}px` }}
              className={cn(
                'fixed inset-y-0 z-50 flex w-full max-w-[min(560px,50vw)] flex-col border-l border-border bg-card shadow-[0_30px_60px_-15px_rgba(0,0,0,0.25)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.6)] sm:min-w-[440px]',
                side === 'right' ? 'right-0' : 'left-0 border-r border-l-0',
                className,
              )}
            >
              {/* The leaving copy keeps the props it was frozen with, so the
                  content goes inert through the provider above for the length
                  of the exit instead of still taking clicks and focus. */}
              <ExitingInert className="flex min-h-0 flex-1 flex-col">{children}</ExitingInert>
            </motion.aside>
          </>
        ) : null}
      </AnimatePresence>
    </ExitingProvider>
  )
}
