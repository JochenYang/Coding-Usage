import { CircleDollarSign } from 'lucide-react'
import { useData } from '@/lib/data-context'
import { useT } from '@/i18n/useT'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { FirstScanState } from '@/components/common/FirstScanState'
import { useAgentScanPending } from '@/lib/hooks/use-first-scan'
import { formatAsOf, formatCompactValue, currencySymbol } from '@/lib/format'
import { convertAmount, type FxRates } from '@/lib/rates'

/** Cost formatter honoring the settings display currency (source data is USD) */
function makeCostText(displayCurrency: string, fxRates: FxRates | null): (costUsd: number) => string {
  return (costUsd) => {
    if (!(costUsd > 0)) return '—'
    const converted = convertAmount(costUsd, 'USD', displayCurrency, fxRates) ?? costUsd
    return `${currencySymbol(displayCurrency)}${converted.toFixed(converted < 1 ? 3 : 2)}`
  }
}

/** Shared cost bar list: label + token/cost with a proportional accent bar */
function CostList({
  rows,
  maxCost,
  costText,
  unpricedLabel,
}: {
  rows: { label: string; tokens: number; costUsd: number; priced: boolean }[]
  maxCost: number
  costText: (costUsd: number) => string
  unpricedLabel: string
}) {
  return (
    <div className="mt-3 space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="space-y-1">
          <div className="flex items-center gap-3 text-xs">
            <span className="min-w-0 flex-1 truncate font-medium text-foreground">{row.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{formatCompactValue(row.tokens)}</span>
            <span className="w-20 shrink-0 text-right tabular-nums text-foreground">
              {row.costUsd > 0 ? costText(row.costUsd) : row.priced ? '—' : unpricedLabel}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${maxCost > 0 ? Math.max(2, (row.costUsd / maxCost) * 100) : 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Cost analysis: current-month spend by provider and by model */
export function CostAnalysisPage() {
  const t = useT()
  const { agentUsage, settings, fxRates } = useData()
  // No data yet is only an empty state once the scan has actually answered
  const agentScanPending = useAgentScanPending()
  const costText = makeCostText(settings.displayCurrency, fxRates)
  const pricing = agentUsage.pricing
  const coverage = agentUsage.priceCoverage
  const hasCost =
    agentUsage.monthTotal.costUsd > 0 || coverage.monthUnknownTokens > 0 || coverage.monthFallbackTokens > 0
  const pricingSourceLabel = pricing
    ? pricing.source === 'models.dev'
      ? t.overview.pricingSourceModelsDev
      : pricing.source === 'openrouter'
        ? t.overview.pricingSourceOpenRouter
        : t.overview.pricingSourceBuiltin
    : ''
  const pricingDate =
    pricing == null
      ? ''
      : pricing.source === 'builtin'
        ? pricing.generatedAt
          ? t.overview.pricingGeneratedAt(pricing.generatedAt)
          : ''
        : t.overview.pricingUpdatedAt(formatAsOf(pricing.fetchedAt))

  if (!hasCost) {
    return (
      <div className="space-y-4">
        <PageHeader title={t.nav.costAnalysis} />
        {agentScanPending ? (
          <FirstScanState />
        ) : (
          <EmptyState
            icon={<CircleDollarSign className="h-6 w-6" />}
            title={t.overview.emptyTitle}
            description={t.overview.emptyDesc}
          />
        )}
      </div>
    )
  }

  const maxProvider = Math.max(...agentUsage.monthCostByProvider.map((r) => r.costUsd), 0)
  const maxModel = Math.max(...agentUsage.monthCostByModel.map((r) => r.costUsd), 0)

  return (
    <div className="space-y-4">
      <PageHeader title={t.nav.costAnalysis} />

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-semibold tabular-nums text-foreground">
            {costText(agentUsage.monthTotal.costUsd)}
          </span>
          <span className="text-xs text-muted-foreground">
            {t.overview.monthCol} · {formatCompactValue(agentUsage.monthTotal.tokens)} {t.common.unitTokens}
          </span>
        </div>
        {pricing && (
          <div className="mt-2 text-[11px] text-subtle">
            {[pricingSourceLabel, pricingDate, t.overview.pricingModelCount(pricing.modelCount)]
              .filter(Boolean)
              .join(' · ')}
          </div>
        )}
        {coverage.monthUnknownTokens > 0 && (
          <div className="mt-2 text-[11px] text-warning">
            {t.overview.costKnownFloor(formatCompactValue(coverage.monthUnknownTokens))}
          </div>
        )}
        {coverage.monthUnknownTokens === 0 && coverage.monthFallbackTokens > 0 && (
          <div className="mt-2 text-[11px] text-subtle">{t.overview.costFallbackPricing}</div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">{t.overview.colProvider}</h2>
          <CostList
            rows={agentUsage.monthCostByProvider}
            maxCost={maxProvider}
            costText={costText}
            unpricedLabel={t.overview.unpriced}
          />
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-sm font-semibold text-foreground">{t.overview.colModel}</h2>
          <CostList
            rows={agentUsage.monthCostByModel}
            maxCost={maxModel}
            costText={costText}
            unpricedLabel={t.overview.unpriced}
          />
        </section>
      </div>
    </div>
  )
}
