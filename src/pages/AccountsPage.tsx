import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Settings, Trash2, Users } from 'lucide-react'
import { useT } from '@/i18n/useT'
import { useData } from '@/lib/data-context'
import { getProviderEntries } from '@/lib/storage'
import { providersByName } from '@/providers/registry'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { Badge } from '@/components/common/Badge'
import { Tooltip } from '@/components/common/Tooltip'
import { Popconfirm } from '@/components/beui/popconfirm'
import { AddAccountMenu } from '@/components/account/AddAccountMenu'
import { ProviderLogo } from '@/components/ProviderLogo'
import { formatAgo } from '@/lib/format'
import type { ProviderConfig } from '@/types'

export interface AccountsPageProps {
  /** Open the account drawer for an existing entry (page never hosts the drawer itself) */
  /** `origin` is the clicked row, so the drawer can grow out of it */
  onEditAccount: (providerId: string, index: number, origin?: Element | null) => void
  /** Open the account drawer in create mode at the given new entry index */
  onAddAccount: (providerId: string, newIndex: number) => void
}

/**
 * Account management page: credential-centric view grouping every account
 * under its provider. Whole rows open the editor via callback; the page keeps
 * no drawer of its own.
 */
/**
 * Stable row key from the entry's own fields (the entry has no id). With the
 * index as the key, deleting a middle row made React reuse that row's node
 * for the next entry and drop the LAST node — nothing moved, so no glide was
 * possible. A hash keeps the key out of the DOM and off the raw field values;
 * `apiKey` is already masked in the renderer.
 */
function rowKey(cfg: ProviderConfig): string {
  let h = 5381
  for (const ch of `${cfg.label ?? ''}\u0000${cfg.apiKey ?? ''}\u0000${cfg.regionId ?? ''}`) h = ((h << 5) + h + ch.charCodeAt(0)) | 0
  return (h >>> 0).toString(36)
}

export function AccountsPage({ onEditAccount, onAddAccount }: AccountsPageProps) {
  const reduce = useReducedMotion()
  const t = useT()
  const { settings, results, deleteEntry } = useData()
  /** Pending row deletion (themed confirm replaces the native message box) */
  const [pendingDelete, setPendingDelete] = useState<{ providerId: string; index: number } | null>(null)

  // Only providers that actually hold accounts form a group; alphabetical so
  // the page matches the add-account picker and the providers grid.
  const groups = providersByName().flatMap((def) => {
    const entries = getProviderEntries(settings, def.id)
    return entries.length > 0 ? [{ def, entries }] : []
  })

  if (groups.length === 0) {
    return (
      <div className="space-y-4">
        <PageHeader
          title={t.manage.accountsTitle}
          description={t.manage.accountsDesc}
          actions={<AddAccountMenu onAdd={onAddAccount} />}
        />
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title={t.manage.noAccounts}
          action={<AddAccountMenu onAdd={onAddAccount} />}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.manage.accountsTitle}
        description={t.manage.accountsDesc}
        actions={<AddAccountMenu onAdd={onAddAccount} />}
      />

      <div className="space-y-6">
        {groups.map(({ def, entries }) => {
          const dupSeen = new Map<string, number>()
          return (
          <section key={def.id} className="relative space-y-2">
            {/* Group head: brand mark + provider name + account count */}
            <div className="flex items-center gap-2 px-1">
              <ProviderLogo def={def} className="h-7 w-7" imgClassName="h-4 w-4" />
              <h3 className="text-sm font-semibold text-foreground">{def.name}</h3>
              <span className="text-xs text-subtle">{t.manage.accountsCount(entries.length)}</span>
            </div>

            {/* popLayout lifts a deleted row out of flow while it fades, so
                the rows below start gliding up at once; `relative` on the
                section is what it is positioned against. */}
            <AnimatePresence initial={false} mode="popLayout">
              {entries.map((cfg, i) => {
              // Result key matches the data layer convention `${providerId}-${index}`
              const fetchedAt = results[`${def.id}-${i}`]?.fetchedAt
              // Two entries with identical fields (the same account added twice)
              // hash to the same key; number the later ones so React still
              // sees distinct rows. Non-duplicates keep the bare key.
              const base = rowKey(cfg)
              const dup = dupSeen.get(base) ?? 0
              dupSeen.set(base, dup + 1)
              return (
                <motion.div
                  key={dup === 0 ? base : `${base}#${dup}`}
                  data-account-row
                  layout={reduce ? false : 'position'}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  transition={{ type: 'spring', duration: reduce ? 0 : 0.22, bounce: 0 }}
                  onClick={(e) => onEditAccount(def.id, i, e.currentTarget)}
                  className="flex cursor-pointer items-center gap-4 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-border-strong hover:bg-muted/40"
                >
                  {/* Left: alias / positional name + masked key tail */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {cfg.label?.trim() || t.card.accountIndex(i + 1)}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-subtle">
                      {cfg.apiKey ? `•••• ${cfg.apiKey.slice(-4)}` : t.card.unconfigured}
                    </p>
                  </div>
                  {/* Middle: enablement badge */}
                  <Badge tone={cfg.enabled ? 'success' : 'neutral'}>
                    {cfg.enabled ? t.manage.enabled : t.manage.disabled}
                  </Badge>
                  {/* Right: last successful fetch time + edit affordance */}
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="whitespace-nowrap text-xs text-muted-foreground">
                      {t.manage.lastOk}
                    </span>
                    <span className="whitespace-nowrap text-xs tabular-nums text-foreground">
                      {fetchedAt ? formatAgo(fetchedAt, Date.now(), t) : t.manage.never}
                    </span>
                  </div>
                  <Tooltip text={t.card.goSettings}>
                    <button
                      type="button"
                      onClick={(e) => {
                        // Row click already opens the editor; avoid double firing
                        e.stopPropagation()
                        onEditAccount(def.id, i, e.currentTarget.closest('[data-account-row]'))
                      }}
                      aria-label={t.card.goSettings}
                      className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                  </Tooltip>
                  {/* The hover tooltip would sit under the open confirmation,
                      so it rests while this row's is showing */}
                  <Tooltip
                    text={t.settings.deleteTooltip}
                    disabled={pendingDelete?.providerId === def.id && pendingDelete.index === i}
                  >
                    <Popconfirm
                      open={pendingDelete?.providerId === def.id && pendingDelete.index === i}
                      onOpenChange={(next) => setPendingDelete(next ? { providerId: def.id, index: i } : null)}
                      title={t.card.deleteTitle}
                      description={t.card.deleteHint}
                      confirmText={t.common.delete}
                      cancelText={t.common.cancel}
                      danger
                      onConfirm={() => {
                        deleteEntry(def.id, i)
                        setPendingDelete(null)
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          // Row click already opens the editor; avoid double firing
                          e.stopPropagation()
                        }}
                        aria-label={t.settings.deleteTooltip}
                        className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </Popconfirm>
                  </Tooltip>
                </motion.div>
              )
            })}
            </AnimatePresence>
          </section>
          )
        })}
      </div>
    </div>
  )
}
