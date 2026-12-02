import { parentPort } from 'node:worker_threads'
import { readDshUsage } from './dsh-usage'

/**
 * DSH transcript reader thread. `readDshUsage` decodes every zstd frame of
 * ~100k-frame append-only transcripts and parses them line by line — seconds
 * of CPU per first scan — and on the main thread that stalled IPC (settings
 * reads, the fetch bridge) right after launch. The same code runs here
 * instead; dsh-usage.ts's session cache lives in this thread and is reused
 * across scans exactly as it was on the main thread.
 *
 * Protocol (see dsh-worker-client.ts): in `{ id, home }`, out `{ id, ok,
 * payload }` or `{ id, ok: false, error }`. `payload` is what `readDshUsage`
 * returned, structurally cloned across the thread boundary.
 */

interface Request {
  id: number
  home: string
}

const isRequest = (value: unknown): value is Request =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Request).id === 'number' &&
  typeof (value as Request).home === 'string'

parentPort?.on('message', async (message: unknown) => {
  if (!isRequest(message)) return
  try {
    const payload = await readDshUsage(message.home)
    parentPort?.postMessage({ id: message.id, ok: true, payload })
  } catch (error) {
    parentPort?.postMessage({
      id: message.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    })
  }
})
