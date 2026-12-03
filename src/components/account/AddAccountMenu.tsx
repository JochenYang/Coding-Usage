import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Plus } from 'lucide-react'
import { EASE_OUT } from '@/lib/ease'
import { ProviderLogo } from '@/components/ProviderLogo'
import { providersByName } from '@/providers/registry'
import { useData } from '@/lib/data-context'
import { getProviderEntries } from '@/lib/storage'
import { useT } from '@/i18n/useT'
import { cn } from '@/lib/cn'
import { claimDismissScope, isTopDismissScope } from '@/lib/hooks/use-dismiss'

/**
 * Shared "Add account" trigger: accent button + dropdown provider picker.
 *
 * Deliberately does NOT use the beui Popover: its goo/animation layer left a
 * visible halo around the trigger (reported repeatedly as a "ring border").
 * This is a bare controlled dropdown with plain motion transforms — same UX,
 * zero ghost paint — and it behaves identically on all three pages that host it.
 *
 * Layout: two columns. The registry is past twenty entries, and a single
 * column ran past the window height, so the panel could only be read by
 * scrolling. Items keep their alphabetical order across the grid (left to
 * right, then down), one line each.
 *
 * Motion: the panel grows out of the trigger's bottom edge (scaleY, origin at
 * the trigger's corner), items fade in row by row once it is mostly open, and
 * one shared highlight block glides between items under the pointer or
 * keyboard focus instead of each item repainting its own background.
 */

/** Panel grows out of the trigger edge; desktop menus run ~2/3 of the mobile timing */
const PANEL_OPEN = { duration: 0.22, ease: EASE_OUT } as const
const PANEL_EXIT = { duration: 0.15, ease: EASE_OUT } as const
/** Items follow in rows (two per row), a little after the panel starts opening */
const ITEM_DELAY_S = 0.06
const ROW_STAGGER_S = 0.03
const ITEM_FADE = { duration: 0.16, ease: EASE_OUT } as const
/** The highlight glides between items with a light spring */
const HIGHLIGHT_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0.1 } as const
const FADE_ONLY = { duration: 0.15 } as const

export function AddAccountMenu({
  onAdd,
  className,
  label,
}: {
  onAdd: (providerId: string, newIndex: number) => void
  className?: string
  /** Override the default "Add account" copy (e.g. "添加套餐计划" on the plans page) */
  label?: string
}) {
  const t = useT()
  const reduce = useReducedMotion()
  const { settings } = useData()
  const [open, setOpen] = useState(false)
  // The item under the pointer or keyboard focus; drives the shared highlight
  const [active, setActive] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  // Alphabetical picker: registry order groups new additions at the end, which
  // reads as arbitrary once the list grows past a screenful.
  const sortedProviders = providersByName()

  // Closing also forgets the highlighted item, so a reopened panel does not
  // start with a stale highlight gliding in from where it last was.
  const close = () => {
    setOpen(false)
    setActive(null)
  }

  // Close on outside pointer / Escape, same semantics as the beui popover.
  // The layer is claimed so a drawer underneath does not close on the same
  // press, and an overlay opened over this menu takes Escape first.
  useEffect(() => {
    if (!open) return
    const inside = (target: Element) => Boolean(rootRef.current?.contains(target))
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && isTopDismissScope(inside) && close()
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close()
    }
    const release = claimDismissScope(inside)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      release()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          'flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white outline-none transition-colors hover:bg-accent-strong',
          className,
        )}
      >
        <Plus className="h-4 w-4" />
        {label ?? t.settings.addAccount}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scaleY: 0.85 }}
            animate={{ opacity: 1, scaleY: 1 }}
            exit={{ opacity: 0, scaleY: reduce ? 1 : 0.9, transition: reduce ? FADE_ONLY : PANEL_EXIT }}
            transition={reduce ? FADE_ONLY : PANEL_OPEN}
            // The panel hangs off the trigger's right edge, so it grows from there
            style={{ transformOrigin: 'top right' }}
            onPointerLeave={() => setActive(null)}
            className="absolute right-0 top-full z-30 mt-1 w-[28rem] max-w-[calc(100vw-3rem)] rounded-xl border border-border bg-popover p-1 shadow-lg"
          >
            <div className="grid grid-cols-2 gap-x-1">
              {sortedProviders.map((def, i) => (
                <motion.button
                  key={def.id}
                  type="button"
                  role="menuitem"
                  initial={reduce ? false : { opacity: 0, y: -4 }}
                  animate={
                    reduce
                      ? undefined
                      : {
                          opacity: 1,
                          y: 0,
                          transition: { ...ITEM_FADE, delay: ITEM_DELAY_S + Math.floor(i / 2) * ROW_STAGGER_S },
                        }
                  }
                  onClick={() => {
                    close()
                    onAdd(def.id, getProviderEntries(settings, def.id).length)
                  }}
                  onPointerEnter={() => setActive(def.id)}
                  onFocus={() => setActive(def.id)}
                  // isolate: the button is its own stacking context, so the
                  // highlight below can sit under the text instead of over it
                  // (an absolutely positioned box otherwise paints above the
                  // non-positioned label).
                  className="relative isolate flex w-full min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm text-popover-foreground transition-colors hover:text-foreground"
                >
                  {active === def.id && (
                    <motion.span
                      layoutId="add-menu-highlight"
                      aria-hidden
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={reduce ? { duration: 0 } : HIGHLIGHT_SPRING}
                      className="absolute inset-0 -z-10 rounded-lg bg-muted"
                    />
                  )}
                  <ProviderLogo def={def} className="h-6 w-6 shrink-0" imgClassName="h-4 w-4" />
                  <span className="truncate">{def.name}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
