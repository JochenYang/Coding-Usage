import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { setDefaultResultOrder } from 'node:dns'

// Bind `localhost` on IPv4: the OS may list ::1 first, which leaves the dev
// server on IPv6 loopback only while Chromium connects to 127.0.0.1 and gets
// ERR_CONNECTION_REFUSED. Same reason as in electron.vite.config.ts.
setDefaultResultOrder('ipv4first')

// Mirrors the electron-vite renderer define: the browser path (dev:web /
// build:web) must see the same build-time version constant or SettingsPage
// crashes at module scope.
const APP_VERSION = (
  JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string }
).version

/**
 * Git-ignored scratch dirs: review probes, preview harnesses, build logs — and
 * files another process holds open (a headless browser's profile). Vite watches
 * the project root by default, and one locked file under .tmp/ took the dev
 * server down with EBUSY on Windows. Ignoring them skips the watching only;
 * the preview pages under .tmp/ are still served.
 *
 * Mirrored in electron.vite.config.ts (the `npm run dev` renderer server).
 */
const WATCH_IGNORED = ['**/.tmp/**', '**/.devflow/**', '**/.playwright-cli/**']

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, 'src') },
      // Same reason as in electron.vite.config.ts (see src/components/logos/lobehub-ui.ts);
      // exact match only, the shim itself imports the kit's Flex files.
      { find: /^@lobehub\/ui$/, replacement: path.resolve(__dirname, 'src/components/logos/lobehub-ui.ts') },
    ],
  },
  server: { watch: { ignored: WATCH_IGNORED } },
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
})
