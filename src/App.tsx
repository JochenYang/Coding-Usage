import { lazy, Suspense, useEffect, useState } from 'react'
import { DataProvider, useData } from './lib/data-context'
import { parseHash, useView, type View } from './lib/router'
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
  const [editor, setEditor] = useState<EditorTarget | null>(null)

  // The overlay body click relays here: focus main + open the alerts page
  useEffect(() => {
    const bridge = window.desktopBridge
    if (!bridge) return
    return bridge.onOpenAlerts(() => navigate('alerts'))
  }, [navigate])

  const openEditor = (pid: string, idx: number) => {
    beginSettingsEdit()
    setEditor({ pid, idx, mode: 'edit' })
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

  return (
    <AppShell view={view} navigate={navigate}>
      <Suspense fallback={null}>
        {view === 'overview' && (
          <OverviewPage onEditAccount={openEditor} onViewAllAlerts={() => navigate('alerts')} />
        )}
        {view === 'agents' && <AgentsPage />}
        {view === 'accounts' && (
          <AccountsPage onEditAccount={openEditor} onAddAccount={openCreateEditor} />
        )}
        {view === 'providers' && (
          <ProvidersPage onAddAccount={openCreateEditor} onEditAccount={openEditor} />
        )}
        {view === 'plans' && <PlansPage onAddAccount={openCreateEditor} />}
        {view === 'alerts' && <AlertsPage />}
        {view === 'settings' && <SettingsPage />}
        {view === 'usage-stats' && <UsageStatsPage />}
        {view === 'cost-analysis' && <CostAnalysisPage />}
        {view === 'trends' && <TrendsPage />}
        {view === 'integrations' && <IntegrationsPage />}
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
        />
      )}
    </AppShell>
  )
}
