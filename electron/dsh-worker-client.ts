import { Worker } from 'node:worker_threads'
import { join } from 'node:path'

/**
 * Runs the DSH transcript reader on a worker thread (electron/dsh-worker.ts,
 * built as dsh-worker.cjs next to main.cjs).
 *
 * The first scan decodes ~100k zstd frames and parses 33 MB of JSONL: seconds
 * of CPU that, on the main thread, delayed every IPC (settings reads, the
 * fetch bridge) during the first seconds after launch. A worker thread moves
 * that work off the main thread; the process-wide CPU and memory stay the same,
 * the main thread just stops waiting on it.
 *
 * Failure policy: the worker is a performance device, never a correctness
 * one. If it cannot be started, errors, exits unexpectedly or times out, the
 * scan runs on the main thread through `fallback` — the pre-worker behaviour.
 * Three start failures in one session stop trying (a broken build would
 * otherwise pay the spawn cost on every scan).
 */

/** How long one scan may take before the main-thread fallback is used */
const WORKER_TIMEOUT_MS = 180_000

const MAX_START_FAILURES = 3

interface Pending {
  resolve: (payload: unknown) => void
  reject: (error: Error) => void
  timer: NodeJS.Timeout
}

let worker: Worker | null = null
let starting: Promise<Worker> | null = null
let startFailures = 0
let nextId = 0
const pending = new Map<number, Pending>()

function failAll(error: Error): void {
  for (const job of pending.values()) {
    clearTimeout(job.timer)
    job.reject(error)
  }
  pending.clear()
}

function onMessage(message: unknown): void {
  const reply = message as { id?: unknown; ok?: unknown; payload?: unknown; error?: unknown }
  if (typeof reply?.id !== 'number') return
  const job = pending.get(reply.id)
  if (!job) return
  pending.delete(reply.id)
  clearTimeout(job.timer)
  if (reply.ok === true) job.resolve(reply.payload)
  else job.reject(new Error(`dsh worker: ${String(reply.error ?? 'unknown error')}`))
}

/**
 * Spawn once and reuse. Resolves on the thread's `online`; a missing or broken
 * worker file surfaces as `error` before that and rejects, so the caller falls
 * back and the failure is counted.
 */
function start(): Promise<Worker> {
  if (worker) return Promise.resolve(worker)
  if (starting) return starting
  const instance = new Worker(join(__dirname, 'dsh-worker.cjs'))
  const ready = new Promise<Worker>((resolve, reject) => {
    instance.once('online', () => resolve(instance))
    instance.once('error', (error) => {
      startFailures++
      if (worker === instance) worker = null
      starting = null
      failAll(error)
      reject(error)
    })
    // A worker that crashes while starting (OOM, AV kill) reports only `exit`,
    // never `error`; count it too or the three-strikes cutoff never applies.
    instance.once('exit', (code) => {
      if (worker === instance) worker = null
      starting = null
      if (code !== 0) {
        startFailures++
        const error = new Error(`dsh worker exited with code ${code}`)
        failAll(error)
        reject(error)
      }
    })
  })
  instance.on('message', onMessage)
  // The worker must not keep the app alive on its own; before-quit terminates
  // it. In a bare Node script (no `app` holding the loop) an unref'd worker
  // lets the process exit mid-await — only Electron main is a supported host.
  instance.unref()
  worker = instance
  starting = ready
  return ready
}

/**
 * `payload` of `readDshUsage(home)` from the worker, or `fallback()`'s result
 * when the worker is unavailable. Never rejects: a worker problem degrades to
 * the main-thread read.
 */
export async function readDshUsageInWorker(
  home: string,
  fallback: () => Promise<unknown | null>,
): Promise<unknown | null> {
  if (startFailures >= MAX_START_FAILURES) return fallback()
  let instance: Worker
  try {
    instance = await start()
  } catch {
    return fallback()
  }
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const id = ++nextId
      const timer = setTimeout(() => {
        pending.delete(id)
        // The scan is still running in the worker; drop it rather than let it
        // race the main-thread fallback for CPU. The next call spawns afresh.
        if (worker === instance) worker = null
        starting = null
        instance.terminate().catch(() => {})
        reject(new Error('dsh worker timed out'))
      }, WORKER_TIMEOUT_MS)
      pending.set(id, { resolve, reject, timer })
      instance.postMessage({ id, home })
    })
  } catch {
    return fallback()
  }
}

/** Stop the worker on quit so it cannot hold the process open; safe to call twice */
export function stopDshWorker(): void {
  const instance = worker
  worker = null
  starting = null
  if (!instance) return
  instance.terminate().catch(() => {})
  failAll(new Error('dsh worker stopped'))
}
