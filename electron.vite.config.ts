import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { setDefaultResultOrder } from 'node:dns'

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

// Single source of truth for the version the settings page displays
const APP_VERSION = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version

// Git-ignored scratch dirs stay out of the renderer's file watcher: a file
// another process holds there (a headless browser's profile) crashed the dev
// server with EBUSY on Windows. Same list and reason as in vite.config.ts.
const WATCH_IGNORED = ['**/.tmp/**', '**/.devflow/**', '**/.playwright-cli/**']

export default defineConfig({
  main: {
    // externalizeDeps keeps dependencies (electron-updater) as runtime requires
    // instead of bundling them; electron and node builtins are always external.
    build: {
      outDir: 'dist-electron',
      emptyOutDir: false,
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
    plugins: [react(), tailwindcss()],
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
})
