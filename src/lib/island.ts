/**
 * Where a new alert batch should be surfaced (see `AlertIsland`).
 *
 * Inside the desktop app the desktop island is the only popup surface: with it
 * switched off nothing pops at all — alerts still reach the alert centre and
 * the bell badge. Without a desktop bridge (the browser build, where the
 * desktop toggle is not rendered) the in-app island is the surface.
 */
export type IslandSurface = 'desktop' | 'in-app' | 'none'

export function islandSurface(hasDesktopBridge: boolean, desktopIsland: boolean): IslandSurface {
  if (!hasDesktopBridge) return 'in-app'
  return desktopIsland ? 'desktop' : 'none'
}
