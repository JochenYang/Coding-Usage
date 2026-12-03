import type { WebContents } from 'electron'

/**
 * Keep a window on the page it loaded.
 *
 * `will-navigate` only fires for navigations the renderer starts; `will-redirect`
 * fires for server redirects of *any* navigation, the dev server's included. So
 * the rule is "our own page may reload, anything else is dropped": a
 * compromised renderer still cannot take a preload-carrying window to another
 * site, while a dev-server redirect or a `location.reload()` keeps working.
 *
 * `file://` needs the path compared too: every file URL reports the same
 * opaque origin, so protocol+host alone would let the renderer navigate to any
 * other local page with this window's preload attached. An unparsable target is
 * refused.
 */
export function guardLocalNavigation(contents: WebContents): void {
  const stays = (url: string): boolean => {
    try {
      const target = new URL(url)
      const current = new URL(contents.getURL() || 'about:blank')
      if (target.protocol !== current.protocol || target.host !== current.host) return false
      if (target.protocol === 'file:') return target.pathname === current.pathname
      return true
    } catch {
      return false
    }
  }
  contents.on('will-navigate', (event, url) => {
    if (!stays(url)) event.preventDefault()
  })
  contents.on('will-redirect', (event, url) => {
    if (!stays(url)) event.preventDefault()
  })
}
