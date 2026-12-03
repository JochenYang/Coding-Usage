import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { DataProvider, useData } from './lib/data-context'
import { parseHash, useView, type View } from './lib/router'
import { EASE_OUT } from './lib/ease'
import { AppShell } from './components/layout/AppShell'
import { AccountDrawer } from './components/account/AccountDrawer'
import { getProvider } from './providers/registry'
import { getProviderEntries } from './lib/storage'
import { IslandSurface, useIslandMode } from './components/layout/IslandSurface'
import { BackgroundRunner, useBackgroundMode } from './components/layout/BackgroundRunner'
import { scheduleSplashReveal, skipSplashFor } from './lib/splash'
import type { ProviderConfig } from './types'

/**
 * One chunk per page: the shell (sidebar, top bar, data layer) is what every
 * route needs, the eleven pages are not — as one bundle they were 3.4 MB of
 * JavaScript parsed up front. Navigations run through startTransition
 * (lib/router.ts), so the current page stays on screen until the next page's
 * chunk is ready and the fallback below only ever shows during the initial
 * load, behind the splash — whose route is prefetched at module scope so even
 * that gap stays closed.
 */
const loaders = {
  overview: () => import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })),
  agents: () => import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage })),
  accounts: () => import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
  providers: () => import('./pages/ProvidersPage').then((m) => ({ default: m.ProvidersPage })),
  plans: () => import('./pages/PlansPage').then((m) => ({ default: m.PlansPage })),
  alerts: () => import('./pages/AlertsPage').then((m) => ({ default: m.AlertsPage })),
  settings: () => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
  'usage-stats': () => import('./pages/UsageStatsPage').then((m) => ({ default: m.UsageStatsPage })),
  'cost-analysis': () => import('./pages/CostAnalysisPage').then((m) => ({ default: m.CostAnalysisPage })),
  trends: () => import('./pages/TrendsPage').then((m) => ({ default: m.TrendsPage })),
  integrations: () => import('./pages/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })),
}
const OverviewPage = lazy(loaders.overview)
const AgentsPage = lazy(loaders.agents)
const AccountsPage = lazy(loaders.accounts)
const ProvidersPage = lazy(loaders.providers)
const PlansPage = lazy(loaders.plans)
const AlertsPage = lazy(loaders.alerts)
const SettingsPage = lazy(loaders.settings)
const UsageStatsPage = lazy(loaders['usage-stats'])
const CostAnalysisPage = lazy(loaders['cost-analysis'])
const TrendsPage = lazy(loaders.trends)
const IntegrationsPage = lazy(loaders.integrations)
// The overlay windows never render a page; the same route check that drops the
// splash keeps them from pulling the overview chunk for nothing.
if (!skipSplashFor(window.location.search, window.location.hash)) {
  void (loaders as Record<View, () => Promise<unknown>>)[parseHash()]()
}

/**
 * The enter animation of a page, at module scope so every mount sees the same
 * objects. No delay: the outgoing fade overlaps it (see PageLayer), so a delay
 * only bought a dead 60 ms before each page appeared — lag on every click,
 * worst when clicking through the rail quickly.
 */
const PAGE_INITIAL = { opacity: 0, x: -12 }
const PAGE_INITIAL_REDUCED = { opacity: 0 }
const PAGE_ENTER = { opacity: 1, x: 0 }
const PAGE_ENTER_REDUCED = { opacity: 1 }
const PAGE_ENTER_TRANSITION = { duration: 0.22, ease: EASE_OUT }
const PAGE_ENTER_TRANSITION_REDUCED = { duration: 0.15 }
/** How long the page being replaced stays on screen while it fades */
const PAGE_FADE_MS = 120
const PAGE_FADE_MS_REDUCED = 150

/**
 * Page layer: the current page, plus at most one fading copy of the page it
 * replaced.
 *
 * AnimatePresence could not bound this. Measured with five rail clicks 100 ms
 * apart, `mode="popLayout"` kept five page wrappers alive at once and every
 * exit stayed open until the clicking stopped (689 ms after the last click), so
 * the screen was a stack of half-faded, offset pages. Two fixed slots give the
 * same overlap without the pile-up: the new page mounts in the idle slot while
 * the page it replaces keeps its own slot — same DOM node and key, so its state
 * survives — and fades there. A newer navigation drops whatever was still
 * fading and fades the page that was actually on screen instead.
 *
 * Motion, not the View Transitions API: a view transition snapshots the whole
 * viewport, which would freeze the sidebar's live capsule glide behind the page
 * animation.
 */
function PageLayer({ view, render }: { view: View; render: (v: View) => ReactNode }) {
  const reduce = useReducedMotion()
  const [state, setState] = useState<{ front: number; outgoing: View | null; view: View }>({
    front: 0,
    outgoing: null,
    view,
  })
  // What the last commit actually showed. A navigation whose chunk never
  // arrived must not become the outgoing copy, and the slot assignment has to
  // be relative to the committed layout, not to a render that may be discarded.
  const committed = useRef({ view, front: 0 })
  useLayoutEffect(() => {
    committed.current = { view, front: state.front }
  })
  if (state.view !== view) {
    // Derived during render, so the outgoing page keeps its slot instead of
    // remounting somewhere else.
    setState({ front: committed.current.front === 0 ? 1 : 0, outgoing: committed.current.view, view })
  }
  const fadeMs = reduce ? PAGE_FADE_MS_REDUCED : PAGE_FADE_MS
  useEffect(() => {
    if (state.outgoing === null) return
    const timer = setTimeout(() => setState((s) => ({ ...s, outgoing: null })), fadeMs)
    return () => clearTimeout(timer)
  }, [state, fadeMs])

  return (
    <div className="relative">
      {[0, 1].map((slot) => {
        const isFront = slot === state.front
        const slotView = isFront ? view : state.outgoing
        if (slotView === null) return null
        return (
          <div
            key={slot}
            // The outgoing copy must not take clicks, focus or a screen reader
            // while it fades.
            aria-hidden={isFront ? undefined : true}
            inert={isFront ? undefined : true}
            className={isFront ? undefined : 'pointer-events-none absolute inset-x-0 top-0'}
            // No transition on the front slot: a page that takes over a slot
            // is faded in by its own enter animation, not twice.
            style={isFront ? undefined : { opacity: 0, transition: `opacity ${fadeMs}ms ease-out` }}
          >
            <motion.div
              key={slotView}
              initial={reduce ? PAGE_INITIAL_REDUCED : PAGE_INITIAL}
              animate={reduce ? PAGE_ENTER_REDUCED : PAGE_ENTER}
              transition={reduce ? PAGE_ENTER_TRANSITION_REDUCED : PAGE_ENTER_TRANSITION}
            >
              {render(slotView)}
            </motion.div>
          </div>
        )
      })}
    </div>
  )
}

export default function App() {
  // Both are plain hash checks, so both run before any early return keeps the
  // hook order stable.
  const islandMode = useIslandMode()
  const backgroundMode = useBackgroundMode()
  // The window opens on the static splash in index.html (see lib/splash.ts):
  // this first commit is on screen behind it, so the timed reveal starts here.
  // Idempotent on the overlay routes, where main.tsx already revealed the page.
  useEffect(scheduleSplashReveal, [])
  // The dedicated island overlay window loads this same bundle with a bare
  // #/island hash: render ONLY the surface there — no DataProvider, so the
  // overlay never runs a second instance of the refresh/scan side effects.
  if (islandMode) return <IslandSurface />
  // The shell's hidden cycle window (#/background) runs one refresh with the
  // data layer and reports back; it renders no UI.
  if (backgroundMode) return <BackgroundRunner />
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  )
}

/** Which provider entry the AccountDrawer is currently operating on */
interface EditorTarget {
  pid: string
  idx: number
  /** create = always append (used by "add account" flows, incl. save-and-continue) */
  mode: 'edit' | 'create'
  /** Viewport y of the row the drawer grows out of (see Drawer's originY) */
  originY?: number
}

/** Vertical centre of the clicked row, for the drawer's transform origin */
function centreYOf(el: Element | null | undefined): number | undefined {
  if (!el) return undefined
  const rect = el.getBoundingClientRect()
  return Math.round(rect.top + rect.height / 2)
}

function Shell() {
  const [view, navigate] = useView()
  const {
    settings,
    updateSettings,
    beginSettingsEdit,
    endSettingsEdit,
    deleteEntry,
  } = useData()
  // The editor target outlives the drawer by one exit animation: unmounting it
  // on close took AnimatePresence with it, so the panel's exit never ran (the
  // `open` prop was a literal `true` and never flipped). `open` drives the
  // animation; the target is dropped when the exit reports completion.
  const [editor, setEditor] = useState<EditorTarget | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const editorOpenRef = useRef(false)
  const setDrawerOpen = (open: boolean) => {
    editorOpenRef.current = open
    setEditorOpen(open)
  }

  // The overlay body click relays here: focus main + open the alerts page
  useEffect(() => {
    const bridge = window.desktopBridge
    if (!bridge) return
    return bridge.onOpenAlerts(() => navigate('alerts'))
  }, [navigate])

  const openEditor = (pid: string, idx: number, origin?: Element | null) => {
    beginSettingsEdit()
    setEditor({ pid, idx, mode: 'edit', originY: centreYOf(origin) })
    setDrawerOpen(true)
  }
  // Create mode targets the append slot at pick time; the drawer keeps an empty
  // form across "save & continue" so consecutive saves each append.
  const openCreateEditor = (pid: string, idx: number) => {
    beginSettingsEdit()
    setEditor({ pid, idx, mode: 'create' })
    setDrawerOpen(true)
  }
  const closeEditor = () => {
    setDrawerOpen(false)
    endSettingsEdit()
  }

  const editorDef = editor ? getProvider(editor.pid) : undefined
  // Create mode always sees an undefined cfg (empty form), no matter how many
  // accounts have been appended since the session started.
  const editorCfg =
    editor && editor.mode === 'edit'
      ? getProviderEntries(settings, editor.pid)[editor.idx]
      : undefined

  /** Save into the existing slot (edit) or append (create mode) */
  const handleEditorSave = (next: ProviderConfig) => {
    if (!editor) return
    const entries = getProviderEntries(settings, editor.pid).slice()
    if (editor.mode === 'create' || editor.idx >= entries.length) entries.push(next)
    else entries[editor.idx] = next
    updateSettings({ ...settings, providers: { ...settings.providers, [editor.pid]: entries } })
  }

  const pageFor = (v: View) => {
    switch (v) {
      case 'overview':
        return <OverviewPage onEditAccount={openEditor} onViewAllAlerts={() => navigate('alerts')} />
      case 'agents':
        return <AgentsPage />
      case 'accounts':
        return <AccountsPage onEditAccount={openEditor} onAddAccount={openCreateEditor} />
      case 'providers':
        return <ProvidersPage onAddAccount={openCreateEditor} onEditAccount={openEditor} />
      case 'plans':
        return <PlansPage onAddAccount={openCreateEditor} />
      case 'alerts':
        return <AlertsPage />
      case 'settings':
        return <SettingsPage />
      case 'usage-stats':
        return <UsageStatsPage />
      case 'cost-analysis':
        return <CostAnalysisPage />
      case 'trends':
        return <TrendsPage />
      case 'integrations':
        return <IntegrationsPage />
    }
  }

  return (
    <AppShell view={view} navigate={navigate}>
      {/* Page switch: the outgoing page only fades (the scroll offset is kept,
          so it may leave the viewport before it is gone) while the next one
          slides in from the rail's side, overlapping it. The commit itself
          waits for the next chunk (startTransition above), so the old page
          never fades to a blank. See PageLayer for why the two slots are
          hand-rolled instead of AnimatePresence. */}
      <Suspense fallback={null}>
        <PageLayer view={view} render={pageFor} />
      </Suspense>

      {editor && editorDef && (
        <AccountDrawer
          open={editorOpen}
          def={editorDef}
          index={editor.idx}
          cfg={editorCfg}
          onSave={handleEditorSave}
          onDelete={
            editorCfg
              ? () => {
                  deleteEntry(editor.pid, editor.idx)
                  // Closing first prevents the drawer from silently re-binding
                  // to the shifted next entry (or flipping to create mode).
                  closeEditor()
                }
              : undefined
          }
          onClose={closeEditor}
          originY={editor.originY}
          onExitComplete={() => {
            // A re-open during the exit cancels it; only drop the target when
            // the drawer really closed.
            if (!editorOpenRef.current) setEditor(null)
          }}
        />
      )}
    </AppShell>
  )
}
