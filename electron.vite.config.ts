import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { setDefaultResultOrder } from 'node:dns'
import { rendererCsp } from './electron/csp'

/**
 * Vite binds `localhost` to whichever address Node's dns.lookup lists first.
 * When the OS answers ::1 first, the renderer server listens on IPv6 loopback
 * only while Electron connects to 127.0.0.1 — "Failed to load URL:
 * http://localhost:5173/ ERR_CONNECTION_REFUSED". Preferring IPv4 keeps the
 * URL, and with it the dev origin's localStorage, on localhost.
 *
 * Mirrored in vite.config.ts (the `npm run dev:web` server).
 */
setDefaultResultOrder('ipv4first')

// Single source of truth for the version the settings page displays. Read by
// absolute path: the config is also imported by a unit test, which does not
// necessarily run from the project root.
const APP_VERSION = (
  JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string }
).version

// Git-ignored scratch dirs stay out of the renderer's file watcher: a file
// another process holds there (a headless browser's profile) crashed the dev
// server with EBUSY on Windows. Same list and reason as in vite.config.ts.
const WATCH_IGNORED = ['**/.tmp/**', '**/.devflow/**', '**/.playwright-cli/**']

/**
 * The packaged renderer is loaded over file://, where Electron cannot inject
 * a response header (`onHeadersReceived` does not apply to the file protocol),
 * so the CSP the shipped page actually gets is this build-time meta tag. Dev
 * keeps the header from applyCsp() in electron/main.ts: the Vite HMR client
 * needs the inline preamble the strict policy forbids.
 */
const cspMeta = () => ({
  name: 'csp-meta',
  apply: 'build' as const,
  transformIndexHtml(html: string) {
    const csp = rendererCsp(false)
    // The policy is interpolated into a double-quoted attribute: a quote in it
    // would end the attribute and silently drop the rest of the policy.
    if (csp.includes('"')) throw new Error('renderer CSP must not contain a double quote')
    if (!html.includes('<head>')) {
      // A packaged renderer with no CSP is the one failure this plugin exists
      // to prevent, so it must stop the build instead of shipping quietly.
      throw new Error('index.html has no <head> to inject the Content-Security-Policy into')
    }
    const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`
    const out = html.replace('<head>', `<head>
    ${meta}`)
    if (!out.includes('Content-Security-Policy')) throw new Error('CSP meta injection did not apply')
    return out
  },
})

export default defineConfig(({ command }) => {
  // Vite's default is `sourcemap: false` and electron-vite adds no default of
  // its own, so a production build has never emitted maps for main/preload. It
  // is written out here for two reasons: dev gets them (`command === 'serve'`),
  // so a main-process stack trace points at the source, and the production
  // value no longer depends on a default — with `emptyOutDir` below, a full
  // build also starts from an empty dist-electron, so no map from an older
  // build can survive into the package (electron-builder excludes `**/*.map`
  // as well).
  const sourcemap = command === 'serve'
  // main is built before preload, so it is the one that may clear the shared
  // dist-electron; in dev the watch build must not wipe what it just wrote.
  const emptyOutDir = command === 'build'
  return {
    main: {
      // externalizeDeps keeps dependencies (electron-updater) as runtime requires
      // instead of bundling them; electron and node builtins are always external.
      build: {
        outDir: 'dist-electron',
        emptyOutDir,
        sourcemap,
        rollupOptions: {
          // Entry keeps a './' prefix: bare 'electron/main.ts' would collide with
          // the default external pattern /^electron\/.+/ (electron subpath import).
          // dsh-worker is the thread the DSH transcript reader runs on (see
          // electron/dsh-worker-client.ts): a separate entry so it is its own
          // file next to main.cjs, which `new Worker()` loads by path.
          input: { main: './electron/main.ts', 'dsh-worker': './electron/dsh-worker.ts' },
          // Force CommonJS with an explicit .cjs extension: the project ships
          // "type": "module", so a plain .js entry would be misread as ESM.
          output: { format: 'cjs', entryFileNames: '[name].cjs' },
        },
      },
    },
    preload: {
      build: {
        outDir: 'dist-electron',
        // Shared output dir with main — emptying here would delete main.cjs
        emptyOutDir: false,
        sourcemap,
        rollupOptions: {
          input: './electron/preload.ts',
          output: { format: 'cjs', entryFileNames: '[name].cjs' },
        },
      },
    },
    renderer: {
      root: '.',
      build: {
        outDir: 'dist',
        // electron-vite defaults every target to minify: false, the renderer
        // included, so the shipped page was 3.4 MB of unminified source. The
        // browser build (vite.config.ts) keeps Vite's default; match it here.
        minify: 'esbuild',
        rollupOptions: { input: 'index.html' },
      },
      plugins: [react(), tailwindcss(), cspMeta()],
      resolve: {
        alias: [
          { find: '@', replacement: path.resolve(__dirname, 'src') },
          // See src/components/logos/lobehub-ui.ts: the icons' Avatar variants
          // pull the whole @lobehub/ui kit through its barrel for one helper.
          // Exact match only — the shim itself imports the kit's Flex files.
          { find: /^@lobehub\/ui$/, replacement: path.resolve(__dirname, 'src/components/logos/lobehub-ui.ts') },
        ],
      },
      // Pre-transform the page chunks when the dev server starts. Without this
      // the first visit to a route pays Vite's on-demand transform of that page
      // and its imports (300–650 ms per page on this machine), which reads as
      // "navigation stutters" only in dev — the shipped build loads a finished
      // chunk in 30–60 ms. Production is unaffected.
      server: { watch: { ignored: WATCH_IGNORED }, warmup: { clientFiles: ['./src/pages/*.tsx'] } },
      define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
    },
  }
})
