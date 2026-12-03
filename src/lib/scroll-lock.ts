/**
 * Page scroll lock for overlays.
 *
 * The app's only scroll container is `<main>` in AppShell — the shell root is
 * `h-screen overflow-hidden`, so locking `document.body` (what the drawers used
 * to do) never stopped anything. Hiding `<main>`'s overflow does remove its
 * scrollbar, which would shift the page sideways by that width, so the width is
 * handed back as padding and the content stays where it was.
 *
 * Reference counted: two drawers can be open at once (the plans page's manage
 * drawer and the account drawer), and closing the outer one must not unlock the
 * page while the inner one is still up.
 */
let depth = 0
let restore: (() => void) | null = null

/** Lock the page's scroll container; the returned function releases this lock. */
export function lockPageScroll(): () => void {
  const target = document.querySelector<HTMLElement>('[data-page-scroll]') ?? document.body
  if (depth === 0) {
    const scrollbar = target.offsetWidth - target.clientWidth
    const prevOverflow = target.style.overflow
    const prevPadding = target.style.paddingRight
    target.style.overflow = 'hidden'
    if (scrollbar > 0) target.style.paddingRight = `${scrollbar}px`
    restore = () => {
      target.style.overflow = prevOverflow
      target.style.paddingRight = prevPadding
    }
  }
  depth++
  let released = false
  return () => {
    if (released) return
    released = true
    depth--
    if (depth === 0 && restore) {
      restore()
      restore = null
    }
  }
}
