/**
 * Content-Security-Policy for the renderer, in one place.
 *
 * Two delivery paths, because a packaged renderer is loaded over `file://`
 * and Electron cannot inject a response header there (`onHeadersReceived`
 * does not apply to the file protocol):
 *
 * - dev: `applyCsp()` in electron/main.ts sets it as a header on the Vite
 *   server's responses, with the two extra doors HMR needs;
 * - packaged: electron.vite.config.ts writes the strict policy into
 *   `dist/index.html` as a meta tag at build time.
 *
 * Everything the page needs (icons, fonts, scripts, styles) ships inside the
 * bundle, so the packaged policy pins every directive to 'self'.
 */
export function rendererCsp(dev: boolean): string {
  return [
    "default-src 'self'",
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    // React writes element style attributes; Tailwind emits a plain stylesheet
    "style-src 'self' 'unsafe-inline'",
    'img-src \'self\' data: blob:',
    "font-src 'self' data:",
    "connect-src 'self'" +
      (dev ? ' ws://localhost:* ws://127.0.0.1:* http://localhost:* http://127.0.0.1:*' : ''),
    "object-src 'none'",
    // No iframe or webview anywhere in the app. frame-src falls back to
    // child-src and then to default-src, so without its own line this policy
    // would let a compromised renderer frame any same-origin page; 'none'
    // closes that.
    "frame-src 'none'",
    "base-uri 'none'",
    // form-action does not fall back to default-src, so it needs its own line:
    // a compromised renderer must not be able to post the page's data to a
    // form target it controls.
    "form-action 'none'",
  ].join('; ')
}
