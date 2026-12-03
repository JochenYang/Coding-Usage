import { BrowserWindow } from 'electron'
import { readSettingsMirror } from './settings-mirror'
import { guardLocalNavigation } from './navigation'

/** How long one background cycle may take before its window is closed anyway. */
const CYCLE_TIMEOUT_MS = 90_000

/**
 * Runs a refresh cycle — accounts, alerts, pushes, snapshots — while no window
 * exists at all, in a hidden window that exists only for that cycle.
 *
 * The main window is hidden, not destroyed, while in the tray and refreshes on
 * its own, so this engine is the fallback for the rare state without a window:
 * before the first one, or after an unexpected destroy. The cheapest correct way
 * to keep the work going is still to let the renderer do it: the shell opens a
 * hidden window on the app's own bundle, the page runs the same
 * refresh/alert/push code it runs when visible, reports `background:done`, and
 * the window is destroyed.
 *
 * Reimplementing that work in the main process was tried and rejected: it means
 * a second alert store, a second push cooldown, a second push log and a second
 * copy of the read state, and those copies drift — an alert already marked read
 * gets pushed again, the integrations page stops seeing background failures, and
 * the trend snapshots simply stop while the window is closed. One window per
 * cycle keeps every piece of that state in one place (the same localStorage),
 * and the peak cost of about 115 MB lasts seconds instead of all day.
 */
export class Background {
  private win: BrowserWindow | null = null
  private timer: NodeJS.Timeout | null = null
  /** Last read interval, so scheduling never races on an await. */
  private minutes = 0
  private stopped = false

  constructor(
    private readonly options: {
      userData: string
      /** True while a real window exists: it refreshes on its own, so skip. */
      hasMainWindow: () => boolean
      /** True while a webhook send started by the cycle window is still running. */
      busy: () => boolean
      /** Loads the app's frontend on the cycle route, as the main window does. */
      load: (win: BrowserWindow) => void
      preload: string
    },
  ) {}

  async start(): Promise<void> {
    this.stopped = false
    this.minutes = await refreshMinutes(this.options.userData)
    this.schedule()
  }

  /** Stops the timer and closes a cycle window that is still open. */
  stop(): void {
    this.stopped = true
    this.clearTimer()
    this.cancelCycle()
  }

  /** Re-reads the interval (a settings write) and re-arms the cycle. */
  async reschedule(): Promise<void> {
    this.minutes = await refreshMinutes(this.options.userData)
    this.schedule()
  }

  /** A window came up: its page does the work, so end the cycle in flight. */
  cancelCycle(): void {
    this.closeWindow()
  }

  /** The cycle window finished: close it, then arm the next cycle. */
  done(sender: Electron.WebContents): void {
    const win = this.win
    if (!win || win.webContents !== sender) return
    // A webhook send outlives the page that asked for it. Closing now would let
    // the message arrive while the cooldown record is lost, and the next cycle
    // would send the same alert again.
    if (this.options.busy()) {
      const retry = setTimeout(() => this.done(sender), 250)
      retry.unref()
      return
    }
    this.closeWindow()
  }

  private clearTimer(): void {
    if (!this.timer) return
    clearTimeout(this.timer)
    this.timer = null
  }

  private schedule(): void {
    this.clearTimer()
    if (this.stopped) return
    // A window of its own refreshes the data — the main window stays alive
    // (hidden) while in the tray — so cycles only run while no window exists
    // at all: before the first one, or after one was destroyed.
    if (this.options.hasMainWindow()) return
    if (this.minutes <= 0) return
    this.timer = setTimeout(() => this.runCycle(), this.minutes * 60_000)
    this.timer.unref()
  }

  private runCycle(): void {
    if (this.stopped || this.win) return
    if (this.options.hasMainWindow()) {
      this.schedule()
      return
    }
    const win = new BrowserWindow({
      show: false,
      width: 480,
      height: 360,
      // The page has work to do while nobody watches: Chromium would otherwise
      // throttle its timers to once a minute.
      webPreferences: {
        preload: this.options.preload,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        backgroundThrottling: false,
      },
    })
    this.win = win
    // The cycle page never navigates; a stray top-level navigation must not
    // inherit the preload either, and it opens no windows at all.
    guardLocalNavigation(win.webContents)
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    // A page that never says it is done (a hung request, a broken build) must
    // not leave the window behind: the cycle is closed either way.
    const guard = setTimeout(() => this.closeWindow(), CYCLE_TIMEOUT_MS)
    guard.unref()
    win.on('closed', () => {
      clearTimeout(guard)
      if (this.win === win) this.win = null
      // Arm the next cycle even if this one ended in a timeout.
      this.schedule()
    })
    this.options.load(win)
  }

  private closeWindow(): void {
    const win = this.win
    if (!win) return
    this.win = null
    if (!win.isDestroyed()) win.destroy()
  }
}

/** Highest auto-refresh interval we arm; anything beyond it counts as off. */
const MAX_REFRESH_MINUTES = 120

/**
 * Lowest interval the tray cycle runs at, whatever the user set. One cycle
 * is a hidden window created, mounted, run and destroyed (~115 MB peak for a
 * few seconds) — at the 15–30 s end of the refresh setting that is a window
 * every half-minute for data nobody is looking at. A product floor on the
 * cycle's own cost, independent of the refresh setting's option list.
 */
const MIN_CYCLE_MINUTES = 1

/**
 * The tray cycle's interval for a stored `autoRefreshMin`: off stays off,
 * anything out of range (an imported backup, a corrupted mirror) is off, and
 * a value below the floor is raised to it.
 */
export function clampCycleMinutes(minutes: unknown): number {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0 || minutes > MAX_REFRESH_MINUTES)
    return 0
  return minutes === 0 ? 0 : Math.max(minutes, MIN_CYCLE_MINUTES)
}

/** The user's refresh interval, read from the settings mirror. */
async function refreshMinutes(userData: string): Promise<number> {
  try {
    const parsed: unknown = JSON.parse((await readSettingsMirror(userData)) ?? 'null')
    if (parsed == null || typeof parsed !== 'object') return 0
    // Clamped, not passed through: an imported backup can carry an unbounded
    // value, and past Node's 2^31-1 ms setTimeout cap `minutes * 60_000`
    // overflows into an immediate fire — the cycle window would close and
    // reopen in a ~90 s loop for the whole session. Off-by-default beats that.
    return clampCycleMinutes((parsed as { autoRefreshMin?: unknown }).autoRefreshMin)
  } catch {
    // No mirror yet: nothing to refresh on a schedule
    return 0
  }
}
