import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import type { AlertItem } from '../src/lib/alerts'
import { THEME_STORAGE_KEY, isDarkMode, parseThemeMode } from '../src/lib/theme-pref'

/**
 * Paint the theme before the first frame. ThemeProvider adds `<html class="dark">`
 * from an effect, which runs after that frame, so a dark launch would show one
 * light frame: the splash paints from index.css tokens, and the window's own
 * background colour only covers the gap before the first frame. The preload runs
 * at document start and is not subject to the page CSP, which is
 * `script-src 'self'` in the packaged build — an inline bootstrap script there
 * would be blocked.
 */
function paintThemeEarly(): boolean {
  const root = document.documentElement
  if (!root) return false
  try {
    const mode = parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY))
    const systemDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    if (isDarkMode(mode, systemDark)) root.classList.add('dark')
  } catch {
    // Storage or matchMedia unavailable: ThemeProvider's effect still applies the class.
  }
  return true
}

if (!paintThemeEarly()) {
  // Document start can run before the parser has created <html>. The first paint
  // cannot happen before it exists, and a MutationObserver callback runs as a
  // microtask right after it appears — still ahead of that paint.
  const observer = new MutationObserver(() => {
    if (paintThemeEarly()) observer.disconnect()
  })
  observer.observe(document, { childList: true })
}

/**
 * Secure bridge between the renderer and the main process. Channel names and
 * signatures mirror the global `DesktopBridge` interface (src/globals.d.ts),
 * backed by handlers registered in electron/main.ts.
 */
const desktopBridge: DesktopBridge = {
  // Plain fact, read-only: lets the renderer hide its custom caption buttons
  // on macOS, where the system traffic lights are the window controls.
  platform: process.platform,
  fetch: (url, headers, init) => ipcRenderer.invoke('net:fetch', url, headers, init),
  webhookSend: (channel, cred, title, text) =>
    ipcRenderer.invoke('webhook:send', channel, cred, title, text),
  backgroundDone: () => ipcRenderer.invoke('background:done'),
  ilinkBegin: () => ipcRenderer.invoke('ilink:begin'),
  ilinkPoll: (qrCode) => ipcRenderer.invoke('ilink:poll', qrCode),
  ilinkActivate: (token) => ipcRenderer.invoke('ilink:activate', token),
  ilinkSessionStart: (token) => ipcRenderer.invoke('ilink:session-start', token),
  ilinkSessionStop: () => ipcRenderer.invoke('ilink:session-stop'),
  islandShow: (alerts) => ipcRenderer.invoke('island:show', alerts),
  islandHide: () => ipcRenderer.invoke('island:hide'),
  islandReady: () => ipcRenderer.invoke('island:ready'),
  islandClickThrough: (clickThrough) => ipcRenderer.invoke('island:clickthrough', clickThrough),
  islandOpenMain: () => ipcRenderer.invoke('island:open-main'),
  onIslandAlert: (callback) => {
    const listener = (_event: IpcRendererEvent, alerts: AlertItem[]) => callback(alerts)
    ipcRenderer.on('island:alert', listener)
    return () => ipcRenderer.removeListener('island:alert', listener)
  },
  onOpenAlerts: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('island:open-alerts', listener)
    return () => ipcRenderer.removeListener('island:open-alerts', listener)
  },
  encrypt: (plain) => ipcRenderer.invoke('safe:encrypt', plain),
  decrypt: (blob) => ipcRenderer.invoke('safe:decrypt', blob),
  migrationPack: (payload, passphrase) => ipcRenderer.invoke('migration:pack', payload, passphrase),
  migrationUnpack: (text, passphrase) => ipcRenderer.invoke('migration:unpack', text, passphrase),
  tokscaleScan: () => ipcRenderer.invoke('tokscale:scan'),
  usageStats: () => ipcRenderer.invoke('usage:stats'),
  usagePurge: (beforeDays) => ipcRenderer.invoke('usage:purge', beforeDays),
  codexQuota: () => ipcRenderer.invoke('codex:quota'),
  claudeUsage: () => ipcRenderer.invoke('claude:usage'),
  geminiUsage: () => ipcRenderer.invoke('gemini:usage'),
  grokUsage: () => ipcRenderer.invoke('grok:usage'),
  qoderQuota: () => ipcRenderer.invoke('qoder:quota'),
  traeUsage: () => ipcRenderer.invoke('trae:usage'),
  traeIntlUsage: () => ipcRenderer.invoke('trae:intl-usage'),
  cursorUsage: () => ipcRenderer.invoke('cursor:usage'),
  copilotUsage: () => ipcRenderer.invoke('copilot:usage'),
  clineQuota: () => ipcRenderer.invoke('cline:quota'),
  jetbrainsQuota: () => ipcRenderer.invoke('jetbrains:quota'),
  windsurfQuota: () => ipcRenderer.invoke('windsurf:quota'),
  kiroQuota: () => ipcRenderer.invoke('kiro:quota'),
  kiloQuota: () => ipcRenderer.invoke('kilo:quota'),
  factoryQuota: () => ipcRenderer.invoke('factory:quota'),
  devinQuota: () => ipcRenderer.invoke('devin:quota'),
  ampUsage: () => ipcRenderer.invoke('amp:usage'),
  alibabaCodingPlanQuota: () => ipcRenderer.invoke('alibaba:quota'),
  qwenCloudQuota: () => ipcRenderer.invoke('qwen:quota'),
  alibabaTokenPlanQuota: () => ipcRenderer.invoke('alitoken:quota'),
  alibabaConnect: (target) => ipcRenderer.invoke('alibaba:connect', target),
  alibabaDisconnect: () => ipcRenderer.invoke('alibaba:disconnect'),
  alibabaSession: () => ipcRenderer.invoke('alibaba:session'),
  pastedRequestSet: (target, text) => ipcRenderer.invoke('pasted:set', target, text),
  pastedRequestClear: (target) => ipcRenderer.invoke('pasted:clear', target),
  quotaSnapshot: () => ipcRenderer.invoke('quota:snapshot'),
  onQuotaUpdated: (callback) => {
    const listener = (_event: IpcRendererEvent, key: string) => callback(key)
    ipcRenderer.on('quota:updated', listener)
    return () => ipcRenderer.removeListener('quota:updated', listener)
  },
  agentConfigRead: (agent) => ipcRenderer.invoke('agentConfig:read', agent),
  agentConfigReveal: (agent, providerId) =>
    ipcRenderer.invoke('agentConfig:reveal', agent, providerId),
  agentConfigSave: (agent, revision, input) =>
    ipcRenderer.invoke('agentConfig:save', agent, revision, input),
  agentConfigRemove: (agent, revision, providerId) =>
    ipcRenderer.invoke('agentConfig:remove', agent, revision, providerId),
  agentConfigListModels: (agent, providerId, override) =>
    ipcRenderer.invoke('agentConfig:listModels', agent, providerId, override),
  agentConfigTestModel: (agent, providerId, modelId) =>
    ipcRenderer.invoke('agentConfig:testModel', agent, providerId, modelId),
  // The login is the CLI's own — no argument is passed and none is accepted:
  // the probe resolves the local identity itself; the handler reads no
  // arguments, and any extra invoke args are simply ignored.
  kimiUsage: () => ipcRenderer.invoke('kimi:usage'),
  // The flavour picks which client's login the probe reads; the main process
  // validates it. No credential travels in either direction.
  antigravityUsage: (flavour) => ipcRenderer.invoke('antigravity:usage', flavour),
  // OpenDesign quota: the device-code login keeps its secret and the stored
  // control key inside the main process — the renderer only sees status and
  // normalized windows. The manual fallback pastes a Cloud console Cookie.
  opendesignQuota: () => ipcRenderer.invoke('opendesign:quota'),
  opendesignLoginStart: () => ipcRenderer.invoke('opendesign:login-start'),
  opendesignLoginPoll: (loginId) => ipcRenderer.invoke('opendesign:login-poll', loginId),
  opendesignLoginCancel: (loginId) => ipcRenderer.invoke('opendesign:login-cancel', loginId),
  opendesignSetCookie: (cookie) => ipcRenderer.invoke('opendesign:set-cookie', cookie),
  opendesignClearCredential: () => ipcRenderer.invoke('opendesign:clear-credential'),
  settingsBackupWrite: (payload) => ipcRenderer.invoke('settings:backup-write', payload),
  settingsBackupRead: () => ipcRenderer.invoke('settings:backup-read'),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:maximize-toggle'),
  hideWindow: () => ipcRenderer.invoke('window:hide'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  syncTrayPrefs: (patch) => ipcRenderer.invoke('prefs:tray-sync', patch),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  getWindowMaximized: () => ipcRenderer.invoke('window:get-maximized'),
  onWindowMaximized: (callback) => {
    const listener = (_event: IpcRendererEvent, maximized: boolean) => callback(maximized)
    ipcRenderer.on('desktop:window-maximized', listener)
    return () => ipcRenderer.removeListener('desktop:window-maximized', listener)
  },
  onCloseRequested: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('desktop:close-requested', listener)
    return () => ipcRenderer.removeListener('desktop:close-requested', listener)
  },
  installUpdate: () => ipcRenderer.invoke('app:install-update'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
  updateState: () => ipcRenderer.invoke('app:update-state'),
  onUpdateStatus: (callback) => {
    const listener = (_event: IpcRendererEvent, status: DesktopUpdateState) => callback(status)
    ipcRenderer.on('desktop:update-status', listener)
    return () => ipcRenderer.removeListener('desktop:update-status', listener)
  },
  onUpdateDownloaded: (callback) => {
    const listener = (_event: IpcRendererEvent, version: string) => callback(version)
    ipcRenderer.on('desktop:update-downloaded', listener)
    return () => ipcRenderer.removeListener('desktop:update-downloaded', listener)
  },
}

contextBridge.exposeInMainWorld('desktopBridge', desktopBridge)
