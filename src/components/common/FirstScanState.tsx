import { Loader } from '@/components/beui/loader'
import { cn } from '@/lib/cn'
import { useT } from '@/i18n/useT'

/**
 * Shown in place of an empty state while the first scan has not answered yet,
 * so "not fetched yet" stops looking like "nothing there".
 */
export function FirstScanState({ className }: { className?: string }) {
  const t = useT()
  return (
    <div className={cn('flex min-h-[40vh] items-center justify-center', className)}>
      <Loader label={t.common.firstScanLoading} />
    </div>
  )
}
