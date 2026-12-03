import { useCallback, useEffect, useRef, useState } from 'react'
import { BellOff, CircleAlert, CircleCheck, Info, Lock, X } from 'lucide-react'
import type { AlertItem, AlertKind } from '@/lib/alerts'
import { newAlertsFor } from '@/lib/alerts'
import { alertDetail, alertTitle } from '@/lib/alert-text'
import { useData } from '@/lib/data-context'
import { islandSurface } from '@/lib/island'
import { useT } from '@/i18n/useT'
import { useView } from '@/lib/router'
import { cn } from '@/lib/cn'
import { isTopDismissScope } from '@/lib/hooks/use-dismiss'
import { notifySound } from '@/lib/sound'
import { DynamicIsland, DynamicIslandView } from '@/components/beui/dynamic-island'

/**
 * Dynamic-island alert surface: when genuinely NEW alerts appear (unknown id,
 * or a resolved-history row flipping back to live on re-fire), the island
 * blooms at the top of the window with the latest alert and a "+N" count. It
 * auto-dismisses after a few seconds; clicking the body jumps to the alerts
 * page, the X just dismisses. This in-window surface is the browser build's
 * (the desktop app pops the overlay instead, or nothing when it is switched
 * off); unlike the webhook channels it has no cooldown — every new alert
 * deserves one popup while the user is at the desk.
 */

const AUTO_DISMISS_MS = 8_000

const KIND_ICON: Record<AlertKind, typeof Info> = {
  'window-reset': CircleAlert,
  'window-restored': CircleCheck,
  'high-usage': Lock,
  'low-balance': Info,
}

const LEVEL_DOT: Record<AlertItem['level'], string> = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  info: 'bg-accent',
}

/** Expanded island body shared by the in-app island and the desktop overlay */
export function AlertIslandBody({
  latest,
  rest,
  onOpen,
  onDismiss,
  dismissLabel,
  openLabel,
}: {
  latest: AlertItem
  rest: number
  onOpen: () => void
  onDismiss: () => void
  dismissLabel: string
  openLabel: string
}) {
  const t = useT()
  const Icon = KIND_ICON[latest.kind]
  return (
    <div className="flex w-full items-center gap-3">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
        aria-label={openLabel}
      >
        <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-island-foreground/10" aria-hidden>
          <Icon className="h-3 w-3" />
          <span className={cn('absolute right-0 top-0 h-1.5 w-1.5 rounded-full ring-2 ring-island', LEVEL_DOT[latest.level])} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-xs font-medium">{alertTitle(latest, t)}</span>
            {rest > 0 && (
              <span className="shrink-0 rounded-full bg-island-foreground/10 px-1.5 py-px text-[10px] tabular-nums">
                {t.island.more(rest)}
              </span>
            )}
          </span>
          {alertDetail(latest, t) && (
            <span className="mt-0.5 block truncate text-[11px] text-island-foreground/60">{alertDetail(latest, t)}</span>
          )}
        </span>
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="shrink-0 rounded-md p-1 text-island-foreground/60 transition-colors hover:bg-island-foreground/10 hover:text-island-foreground"
      >
        {rest > 0 ? <BellOff className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
      </button>
    </div>
  )
}

export function AlertIsland() {
  const t = useT()
  const { alerts, settings } = useData()
  const [, navigate] = useView()
  const [batch, setBatch] = useState<AlertItem[]>([])
  // Snapshot the island renders. It outlives the batch: dismissal empties the
  // batch (which closes the island), and the body is dropped only once the
  // collapse animation reports completion — otherwise the whole surface would
  // vanish in a single frame.
  const [shown, setShown] = useState<{ latest: AlertItem; rest: number } | null>(null)
  // The desktop island is the only popup surface inside the app: switched off,
  // nothing pops (alerts still reach the alert centre and the bell badge). The
  // in-app island is the browser build's surface, where the toggle is absent.
  const surface = islandSurface(!!window.desktopBridge, settings.desktopIsland)
  // Diff baseline: the alerts set from the previous render (id → resolved).
  // A re-firing condition pops again: its id is known, but it flipped from
  // resolved history back to live — that transition is a new event.
  const prevRef = useRef<Map<string, boolean>>(new Map(alerts.map((a) => [a.id, a.resolved === true])))

  useEffect(() => {
    const prev = prevRef.current
    prevRef.current = new Map(alerts.map((a) => [a.id, a.resolved === true]))
    const fresh = newAlertsFor(prev, alerts)
    if (fresh.length === 0) return
    // No surface, no chime: with the desktop island off nothing pops at all.
    if (surface === 'none') return
    // One chime per batch, whatever surface shows it. Gated by the app-wide
    // sound switch inside `play()`; a first launch with a backlog of live
    // alerts counts as one batch too.
    notifySound.play()
    if (surface === 'desktop') {
      void window.desktopBridge?.islandShow(fresh)
      return
    }
    // Append (dedup by id) so an island that is already up absorbs new
    // arrivals instead of restarting
    setBatch((current) => {
      const seen = new Set(current.map((a) => a.id))
      return [...current, ...fresh.filter((a) => !seen.has(a.id))]
    })
  }, [alerts, surface])

  // Closing is a two-step: emptying the batch closes the island (so the shell
  // collapses), and `onExitComplete` then clears the retained body.
  const dismiss = useCallback(() => setBatch([]), [])

  // Mirror the newest arrival onto the island. The island is open exactly while
  // the batch is non-empty; the body survives the collapse via `shown`.
  useEffect(() => {
    if (batch.length === 0) return
    setShown({ latest: batch[batch.length - 1], rest: batch.length - 1 })
  }, [batch])

  const open = batch.length > 0

  // Auto-dismiss; the timer restarts whenever the batch changes. A keyboard
  // user who tabbed into the island (or a pointer resting on it) must not have
  // it vanish under them, so the countdown is held while it has focus or hover
  // and resumes from the top once they leave.
  const surfaceRef = useRef<HTMLDivElement>(null)
  const held = useRef(false)
  useEffect(() => {
    if (batch.length === 0) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const start = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        if (held.current) start()
        else dismiss()
      }, AUTO_DISMISS_MS)
    }
    const setHeld = (value: boolean) => {
      if (held.current === value) return
      held.current = value
      start()
    }
    const surface = surfaceRef.current
    const onFocusIn = () => setHeld(true)
    const onFocusOut = (event: FocusEvent) => {
      if (!surface?.contains(event.relatedTarget as Node | null)) setHeld(false)
    }
    const onEnter = () => setHeld(true)
    const onLeave = () => setHeld(false)
    start()
    surface?.addEventListener('focusin', onFocusIn)
    surface?.addEventListener('focusout', onFocusOut)
    surface?.addEventListener('pointerenter', onEnter)
    surface?.addEventListener('pointerleave', onLeave)
    return () => {
      if (timer) clearTimeout(timer)
      held.current = false
      surface?.removeEventListener('focusin', onFocusIn)
      surface?.removeEventListener('focusout', onFocusOut)
      surface?.removeEventListener('pointerenter', onEnter)
      surface?.removeEventListener('pointerleave', onLeave)
    }
  }, [batch, dismiss])

  // Escape dismisses it too: the island is a status surface, not a dialog, so
  // it never took focus — but once a keyboard user is inside it, Escape is how
  // they get it out of the way. It never claims the layer: with a drawer or a
  // dialog open, that overlay answers the press and the island stays put.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isTopDismissScope()) dismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, dismiss])

  if (!shown) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center">
      <div ref={surfaceRef} className="pointer-events-auto">
        <DynamicIsland
          view={open ? 'alert' : null}
          open={open}
          onExitComplete={() => setShown(null)}
          compact={<span className="h-2 w-2 rounded-full bg-island-foreground/25" aria-hidden />}
        >
          <DynamicIslandView id="alert" className="min-w-[320px] max-w-[460px] py-2.5">
            <AlertIslandBody
              latest={shown.latest}
              rest={shown.rest}
              onOpen={() => {
                dismiss()
                navigate('alerts')
              }}
              onDismiss={dismiss}
              dismissLabel={t.island.dismiss}
              openLabel={t.nav.alerts}
            />
          </DynamicIslandView>
        </DynamicIsland>
      </div>
    </div>
  )
}
