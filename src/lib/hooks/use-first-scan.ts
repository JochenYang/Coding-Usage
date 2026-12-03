import { useData } from '@/lib/data-context'

/**
 * True until the first provider refresh cycle has finished.
 *
 * An empty list before that means "nothing fetched yet", not "nothing there" —
 * the two used to look the same, so a cold start flashed every empty state
 * until the first scan landed.
 */
export function useFirstScanPending(): boolean {
  const { refreshTick } = useData()
  return refreshTick === 0
}

/**
 * The same question for the local-agent scan, which runs on its own schedule.
 * The boot view model reports no error and no scan time; a scan that really
 * ran and found nothing reports `EMPTY_SCAN_REASON` instead, and a failed one
 * reports its reason — so "no error and no scan time" is exactly "not scanned
 * yet". Only consulted where there is no data to show.
 *
 * Browser mode has no local-agent scan at all (the main process is what reads
 * those files), so there is nothing to wait for and the pages must show their
 * empty state instead of spinning forever.
 */
export function useAgentScanPending(): boolean {
  const { agentUsage } = useData()
  if (typeof window === 'undefined' || !window.desktopBridge) return false
  return agentUsage.scannedAt === null && agentUsage.error === null
}
