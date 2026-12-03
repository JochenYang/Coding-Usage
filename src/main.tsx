import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import './index.css'
import App from './App'
import { LocaleProvider, dictFor, loadInitialLocale } from './i18n/LocaleProvider'
import { ThemeProvider } from './components/ThemeProvider'
import { armSplashFallback, markSloganFilled, skipSplashFor } from './lib/splash'

// The static splash in index.html is the cold launch's first paint. The island
// overlay and the hidden cycle window load this same bundle, and a window rebuilt
// after a destroy loads it with ?splash=0: all of them must render unobstructed —
// drop the splash and reveal before anything paints. A cold launch instead arms
// the fallback that uncovers it if the bundle throws, and fills in the slogan in
// the stored locale — the splash is static HTML, so the dictionary can only reach
// it from here, before the window is ever shown.
if (skipSplashFor(window.location.search, window.location.hash)) {
  document.getElementById('splash')?.remove()
  document.documentElement.classList.add('app-ready')
} else {
  armSplashFallback()
  const slogan = document.querySelector<HTMLElement>('.splash-slogan')
  if (slogan) slogan.textContent = dictFor(loadInitialLocale()).app.splashSlogan
  // The reveal waits until the slogan has been readable (lib/splash.ts): the
  // bundle can evaluate seconds into a cold start, well after the first paint.
  markSloganFilled()
}

// LocaleProvider must wrap ThemeProvider so ThemeProvider's children (Header)
// can call useLocale() if needed in the future, and so the language switcher
// persists independently of the theme.
// MotionConfig is the app-wide floor for reduced motion: every motion
// transform/layout animation lands instantly when the OS asks for less motion,
// opacity fades stay. Components still read useReducedMotion() themselves for
// finer downgrades (a drawer fades instead of sliding, lists do not stagger).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <LocaleProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </LocaleProvider>
    </MotionConfig>
  </StrictMode>,
)
