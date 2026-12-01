import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { LocaleProvider, dictFor, loadInitialLocale } from './i18n/LocaleProvider'
import { ThemeProvider } from './components/ThemeProvider'
import { armSplashFallback, skipSplashFor } from './lib/splash'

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
}

// LocaleProvider must wrap ThemeProvider so ThemeProvider's children (Header)
// can call useLocale() if needed in the future, and so the language switcher
// persists independently of the theme.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LocaleProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </LocaleProvider>
  </StrictMode>,
)
