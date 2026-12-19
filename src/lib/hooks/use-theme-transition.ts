import { useCallback, useRef } from 'react'
import { useReducedMotion } from 'motion/react'

/**
 * Theme switch transition — the circle-with-blur reveal of
 * beui.dev/components/motion/theme-toggle (the stylesheet side lives in
 * src/index.css). The other three variants that port shipped with had no caller.
 *
 * `document.startViewTransition` snapshots the page, runs the callback, then
 * animates between the two frames. The callback must therefore make the DOM flip
 * happen synchronously: ThemeProvider applies the `dark` class inside setTheme
 * for exactly that reason, instead of leaving it to the effect that runs after
 * the next commit.
 *
 * Reduced motion (and engines without the API) fall back to an instant switch.
 */

/** Where the circle opens from. */
export type ThemeTransitionOrigin =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center'

const CIRCLE_ORIGIN: Record<ThemeTransitionOrigin, string> = {
  'top-left': '0% 0%',
  'top-right': '100% 0%',
  'bottom-left': '0% 100%',
  'bottom-right': '100% 100%',
  center: '50% 50%',
}

export interface ThemeTransitionOptions {
  /**
   * Reveal origin. Default: "top-right" — the theme button sits in the top bar's
   * right cluster, so the circle opens away from the control that started it.
   */
  origin?: ThemeTransitionOrigin
}

export function useThemeTransition({
  origin = 'top-right',
}: ThemeTransitionOptions = {}): { runTransition: (apply: () => void) => void } {
  const reduce = useReducedMotion() ?? false
  // Which run set the flag. A transition that is skipped by a newer one still
  // runs its cleanup, and must not take the new run's flag with it.
  const latestRun = useRef(0)

  const runTransition = useCallback(
    (apply: () => void) => {
      // `startViewTransition` is typed as always present; the typeof check is the
      // runtime guard for engines that predate it.
      if (reduce || typeof document.startViewTransition !== 'function') {
        apply()
        return
      }
      const root = document.documentElement
      root.style.setProperty('--theme-vt-origin', CIRCLE_ORIGIN[origin])
      // The attribute is what the stylesheet keys the reveal on. It has to stay
      // until the animation ends or the new frame loses its animation-name.
      const run = ++latestRun.current
      root.dataset.themeVt = ''
      const transition = document.startViewTransition(apply)
      void transition.finished
        // `finished` rejects when a newer transition skips this one.
        .catch(() => {})
        .finally(() => {
          if (run === latestRun.current) delete root.dataset.themeVt
        })
    },
    [reduce, origin],
  )

  return { runTransition }
}
