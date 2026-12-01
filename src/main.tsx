import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { LocaleProvider, dictFor, loadInitialLocale } from './i18n/LocaleProvider'
import { ThemeProvider } from './components/ThemeProvider'
import { armSplashFallback, isOverlayRoute } from './lib/splash'

// The static splash in index.html is the main window's first paint. The island
// overlay and the hidden cycle window load this same bundle and must render
// unobstructed: drop the splash and reveal before anything paints. The main
// window instead arms the fallback that uncovers it if the bundle throws, and
// fills in the slogan in the stored locale — the splash is static HTML, so the
// dictionary can only reach it from here, before the window is ever shown.
if (isOverlayRoute()) {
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
