/**
 * Startup splash: `#splash` in index.html is the first window's first paint,
 * before React — a cold-launch moment only. The window is shown on
 * `ready-to-show` with a theme-matched background (electron/main.ts), so the
 * sequence the user sees is: base colour → this splash → the app crossfading in.
 * Windows rebuilt later in the same process (after a destroy) load with
 * `?splash=0` and skip it (`skipSplashFor`), opening straight into the UI.
 *
 * The reveal is driven from the renderer. `scheduleSplashReveal` (App's first
 * effect) holds the splash for MIN_SPLASH_MS from the first paint — not from
 * navigation start, which a cold start spends loading — and until the slogan has
 * been readable for MIN_SLOGAN_MS, then adds `html.app-ready` (index.html
 * crossfades the app in and the splash out) and drops the node.
 * `armSplashFallback` (main.tsx) uncovers the page early when the bundle throws
 * or when nothing has revealed it by SPLASH_GUARD_MS — a splash that breathes
 * forever reads as "still loading".
 */

/** Measured from the first paint (performance paint timing), the same way iScrcpy times its splash. */
export const MIN_SPLASH_MS = 3000
/**
 * How long the slogan stays readable once `main.tsx` has written it. The bundle
 * can evaluate seconds into a cold start, so without this the reveal — anchored
 * to the first paint — could uncover the page the moment the text arrives.
 */
export const MIN_SLOGAN_MS = 800
/** Hard bound: past this the page is uncovered whatever happened. */
export const SPLASH_GUARD_MS = 10_000
/** The crossfade in index.html (0.4s; ~0 under reduced motion, where src/index.css pins every transition to 0.01ms) plus slack. */
const REMOVE_AFTER_MS = 600

/** When `main.tsx` wrote the slogan text; 0 until it has. */
let sloganFilledAt = 0

export function markSloganFilled(): void {
  sloganFilledAt = performance.now()
}

/**
 * How long to wait before the reveal, given the ms elapsed since the first
 * paint and since the slogan text appeared. `sloganShownMs` defaults to
 * "already readable", which is the plain minimum-splash behaviour.
 */
export function splashRevealDelay(elapsedMs: number, sloganShownMs: number = MIN_SLOGAN_MS): number {
  return Math.max(0, MIN_SPLASH_MS - elapsedMs, MIN_SLOGAN_MS - sloganShownMs)
}

/** First contentful paint, or 0 when the browser has not reported one — then elapsed time counts from navigation start. */
function firstPaintMs(): number {
  const entries = typeof performance.getEntriesByType === 'function' ? performance.getEntriesByType('paint') : []
  const first = entries.find((entry) => entry.name === 'first-contentful-paint')
  return first ? first.startTime : 0
}

/** The island overlay and the hidden cycle window load this bundle without the splash;
 * so does any window the main process rebuilt after its first one (`?splash=0`) —
 * those must open straight into the UI. */
export function skipSplashFor(search: string, hash: string): boolean {
  if (hash.startsWith('#/island') || hash.startsWith('#/background')) return true
  return new URLSearchParams(search).get('splash') === '0'
}

export function revealSplash(): void {
  const root = document.documentElement
  if (root.classList.contains('app-ready')) return
  root.classList.add('app-ready')
  window.setTimeout(() => document.getElementById('splash')?.remove(), REMOVE_AFTER_MS)
}

/** App's first effect: reveal after the minimum splash time. Returns the cleanup. */
export function scheduleSplashReveal(): () => void {
  const now = performance.now()
  const sinceFirstPaint = now - firstPaintMs()
  const sinceSlogan = sloganFilledAt > 0 ? now - sloganFilledAt : 0
  const timer = window.setTimeout(revealSplash, splashRevealDelay(sinceFirstPaint, sinceSlogan))
  return () => window.clearTimeout(timer)
}

/**
 * Bundle-side safety net, armed before React mounts. Runtime errors only: a
 * stray unhandled rejection from the data layer at startup is common enough
 * that it must not cut the splash short, so that event is deliberately not
 * listened to.
 */
export function armSplashFallback(): void {
  // An uncaught error means the app may never mount, so the page is uncovered
  // at once — but say why, or a splash that ends early is impossible to diagnose.
  window.addEventListener(
    'error',
    (event: ErrorEvent) => {
      console.warn('[splash] revealed early by an uncaught error', event.error ?? event.message)
      revealSplash()
    },
    { once: true },
  )
  window.setTimeout(revealSplash, SPLASH_GUARD_MS)
}
