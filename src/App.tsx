import { lazy, Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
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
  const reduce = useReducedMotion()
  const {
    settings,
    updateSettings,
    beginSettingsEdit,
    endSettingsEdit,
    deleteEntry,
  } = useData()
  const [editor, setEditor] = useState<EditorTarget | null>(null)

  // The overlay body click relays here: focus main + open the alerts page
  useEffect(() => {
    const bridge = window.desktopBridge
    if (!bridge) return
    return bridge.onOpenAlerts(() => navigate('alerts'))
  }, [navigate])

  const openEditor = (pid: string, idx: number, origin?: Element | null) => {
    beginSettingsEdit()
    setEditor({ pid, idx, mode: 'edit', originY: centreYOf(origin) })
  }
  // Create mode targets the append slot at pick time; the drawer keeps an empty
  // form across "save & continue" so consecutive saves each append.
  const openCreateEditor = (pid: string, idx: number) => {
    beginSettingsEdit()
    setEditor({ pid, idx, mode: 'create' })
  }
  const closeEditor = () => {
    setEditor(null)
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
          slides in from the rail's side. popLayout lifts the outgoing page
          out of flow so the two overlap without a layout jump; the commit
          itself waits for the next chunk (startTransition above), so the old
          page never fades to a blank. Motion, not the View Transitions API:
          a view transition snapshots the whole viewport, which would freeze
          the sidebar's live capsule glide behind the page animation. */}
      <Suspense fallback={null}>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={view}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            // The outgoing page stays mounted (and clickable) for the 120ms
            // fade; cut hit-testing on it immediately. pointer-events is not
            // animatable, so motion applies it the moment the exit starts.
            exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: reduce ? 0.15 : 0.12, ease: EASE_OUT } }}
            transition={reduce ? { duration: 0.15 } : { duration: 0.22, ease: EASE_OUT, delay: 0.06 }}
          >
            {pageFor(view)}
          </motion.div>
        </AnimatePresence>
      </Suspense>

      {editor && editorDef && (
        <AccountDrawer
          open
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
        />
      )}
    </AppShell>
  )
}
