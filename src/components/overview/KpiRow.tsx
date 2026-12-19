import type { ReactNode } from 'react'
import { BarChart3, CircleDollarSign, TrendingUp, Users } from 'lucide-react'
import { cn } from '@/lib/cn'
import { currencySymbol, formatAmount, formatCompactValue } from '@/lib/format'
import type { BalanceProviderInfo, KpisVM } from '@/lib/overview'
import { ProviderLogo } from '@/components/ProviderLogo'
import { Tooltip } from '@/components/common/Tooltip'
import { useLocale } from '@/i18n/LocaleProvider'
import { StatCard } from '@/components/common/StatCard'
import { useT } from '@/i18n/useT'
// Cut from the design sheet (assets: dashborad.png), transparent background,
// shown well under their native size
import tokenStack from '@/assets/dashboard/token-stack.png'
import wallet from '@/assets/dashboard/wallet.png'
import onlineUsers from '@/assets/dashboard/online-users.png'
import growth from '@/assets/dashboard/growth.png'

export interface KpiRowProps {
  kpis: KpisVM
  /** Display currency the balance figure was converted into (drives the symbol) */
  displayCurrency: string
  /** Per-provider (+currency) balances, richest first — drives chips & hover list */
  balanceItems?: BalanceProviderInfo[]
  className?: string
}

/** Em-dash placeholder keeps all four cards visually aligned when data is missing */
function Dash() {
  return <span className="text-xs text-subtle">&mdash;</span>
}

/**
 * Brand illustration in a KPI card's free bottom-right corner. The cards are
 * as tall as the trend chart beside them, which leaves a band under the
 * footer line; the illustration is sized to sit entirely inside that band, so
 * it can never reach the figures above it.
 */
function KpiIllustration({ src }: { src: string }) {
  return <img src={src} alt="" className="h-17 w-auto max-w-[64%] select-none" />
}

const QUOTA_ILLUSTRATION = <KpiIllustration src={tokenStack} />
const WALLET_ILLUSTRATION = <KpiIllustration src={wallet} />

/** Top row of overview KPI cards: quota / balance / online / today's usage */
export function KpiRow({ kpis, displayCurrency, balanceItems, className }: KpiRowProps) {
  const t = useT()
  const { locale } = useLocale()

  const balanceInfos = balanceItems ?? []
  // Distinct provider marks for the chip cluster (a provider may appear twice
  // when it holds two currencies)
  const chipDefs = [...new Map(balanceInfos.map((i) => [i.def.id, i.def])).values()]
  const balanceValue =
    kpis.balanceDisplay != null
      ? `${currencySymbol(displayCurrency)}${formatAmount(kpis.balanceDisplay, locale)}`
      : '—'

  // 0 providers → generic glyph; 1 → its brand mark; several → overlapped
  // cluster plus a hover breakdown so multiple pay-as-you-go balances stay
  // tellable apart without cramming the card
  let balanceCard = (
    <StatCard
      title={t.overview.kpiBalance}
      icon={CircleDollarSign}
      iconClassName="text-warning"
      value={balanceValue}
      footer={<Dash />}
      illustration={WALLET_ILLUSTRATION}
    />
  )
  if (balanceInfos.length === 1) {
    balanceCard = (
      <StatCard
        title={t.overview.kpiBalance}
        icon={CircleDollarSign}
        iconSlot={
          <ProviderLogo
            def={balanceInfos[0].def}
            className="h-8 w-8 rounded-lg bg-muted"
            imgClassName="h-4 w-4"
          />
        }
        value={balanceValue}
        footer={<Dash />}
        illustration={WALLET_ILLUSTRATION}
      />
    )
  } else if (balanceInfos.length > 1) {
    // The floating Tooltip, anchored to the FIGURE rather than the card: the
    // card reserves a footer line below the value, so anchoring to the card
    // edge left the bubble ~85px below the number it describes. Wrapping the
    // value line puts it right under the figure it breaks down.
    balanceCard = (
      <StatCard
        title={t.overview.kpiBalance}
        icon={CircleDollarSign}
        className="h-full"
        iconSlot={
          <span className="flex -space-x-2">
            {chipDefs.slice(0, 2).map((def) => (
              <ProviderLogo
                key={def.id}
                def={def}
                className="h-8 w-8 rounded-lg ring-2 ring-accent-soft"
                imgClassName="h-4 w-4"
              />
            ))}
          </span>
        }
        value={balanceValue}
        valueSlot={
          <Tooltip
            floating
            side="bottom"
            className="relative mt-2 w-full justify-start align-middle"
            bubbleClassName="w-max whitespace-normal p-2.5 text-left font-normal"
            text={
              <ul className="space-y-1.5">
                {balanceInfos.map((info) => (
                  <li key={`${info.def.id}|${info.unit}`}>
                    <div className="flex items-center gap-2 text-xs">
                      <ProviderLogo def={info.def} className="h-5 w-5 rounded-md" imgClassName="h-3 w-3" />
                      <span className="min-w-0 flex-1 truncate text-foreground">
                        {info.def.name}
                        <span className="ml-1 text-subtle">{info.unit}</span>
                      </span>
                      <span className="tabular-nums text-foreground">
                        {`${currencySymbol(info.unit)}${formatAmount(info.rawAmount, locale)}`}
                      </span>
                    </div>
                    {info.detail.length > 0 && (
                      <div className="mt-0.5 space-y-0.5 pl-7">
                        {info.detail.map((d, i) => (
                          <div
                            key={`${d.label}-${i}`}
                            className="flex items-center justify-between gap-2 text-[11px] text-subtle"
                          >
                            <span className="min-w-0 truncate">{d.label}</span>
                            <span className="shrink-0 tabular-nums">
                              {d.value >= 1000
                                ? formatCompactValue(d.value)
                                : formatAmount(d.value, locale)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            }
          >
            <span className="block cursor-default text-[28px] font-semibold leading-tight tabular-nums text-foreground">
              {balanceValue}
            </span>
          </Tooltip>
        }
        footer={<Dash />}
        illustration={WALLET_ILLUSTRATION}
      />
    )
  }

  const quotaValue =
    kpis.totalQuotaTokens != null ? formatCompactValue(kpis.totalQuotaTokens) : '—'

  // Card 1 footer repeats today's usage as context for the quota figure
  const quotaFooter =
    kpis.todayUsed != null ? (
      <span className="text-xs text-accent-text">
        {`+${formatCompactValue(kpis.todayUsed)} ${t.overview.kpiToday}`}
      </span>
    ) : (
      <Dash />
    )

  // Online-rate tone escalates as availability drops (text-grade colours: the
  // plain status tokens are too light to read as small text)
  const rateTone =
    kpis.onlineRatePct >= 60
      ? 'text-online-text'
      : kpis.onlineRatePct >= 30
        ? 'text-warning-text'
        : 'text-danger-text'

  // Day-over-day delta; higher consumption than yesterday reads as a warning
  let todayFooter: ReactNode = <Dash />
  if (kpis.todayUsed != null && kpis.yesterdayUsed != null && kpis.yesterdayUsed > 0) {
    const delta = ((kpis.todayUsed - kpis.yesterdayUsed) / kpis.yesterdayUsed) * 100
    todayFooter = (
      <span className={cn('text-xs', delta >= 0 ? 'text-danger-text' : 'text-online-text')}>
        {`${delta >= 0 ? '+' : ''}${delta.toFixed(1)}% ${t.overview.vsYesterday}`}
      </span>
    )
  }

  return (
    <div className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4', className)}>
      <StatCard
        title={t.overview.kpiTotalQuota}
        icon={BarChart3}
        value={quotaValue}
        footer={quotaFooter}
        illustration={QUOTA_ILLUSTRATION}
      />
      {balanceCard}
      <StatCard
        title={t.overview.kpiOnline}
        icon={Users}
        value={`${kpis.onlineCount} / ${kpis.configuredCount}`}
        footer={
          <span className={cn('text-xs', rateTone)}>
            {`${kpis.onlineRatePct}% ${t.overview.onlineRate}`}
          </span>
        }
        illustration={<KpiIllustration src={onlineUsers} />}
      />
      <StatCard
        title={t.overview.kpiToday}
        icon={TrendingUp}
        value={kpis.todayUsed != null ? formatCompactValue(kpis.todayUsed) : '—'}
        footer={todayFooter}
        illustration={<KpiIllustration src={growth} />}
      />
    </div>
  )
}
