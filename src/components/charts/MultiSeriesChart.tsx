import { AnimatePresence, animate, motion, useInView, useReducedMotion, useTransform, type MotionValue, motionValue } from 'motion/react'
import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/cn'
import { EASE_OUT } from '@/lib/ease'
import { formatCompactValue } from '@/lib/format'
import { CHART_W, labelIndexes, niceTicks, r2, smoothPath, type PlotCoord } from '@/lib/chart-math'
import { useChartKeyboard } from '@/lib/hooks/use-chart-keyboard'
import { ChartLegend, type LegendItem } from './ChartLegend'
import { ChartTooltip, tooltipAnchor, type TooltipRow } from './ChartTooltip'

/**
 * Multi-series line chart: one smoothed curve per model.
 *
 * Used by the "split by model" view, where the interesting question is how the
 * mix of models shifted over time rather than what the total was. Series are
 * already filtered/sorted by the caller; this component only lays them out.
 *
 * Every sample is a pair of springs keyed by series and column, so a new
 * range, a switched-off model or a rescaled axis morphs the curves instead of
 * redrawing them. The lines draw in left to right the first time the chart
 * scrolls into view. Inspecting a column glides a crosshair with haloed dots
 * and recedes everything right of it, and the date under the crosshair rolls
 * onto a pill while the labels it would cover step aside.
 *
 * Curves carry no per-point markers (they turn a busy chart into beads on a
 * string); the hovered column is the one place a value is pinpointed, and the
 * legend doubles as the series filter so switching a model off does not require
 * leaving the chart.
 *
 * Motion modelled on beui.dev/charts/line-chart; the geometry stays in the
 * shared viewBox so the chart keeps scaling with its container for free.
 */

export interface MultiSeries {
  /** Stable unique identity for React keys (truncated labels can collide) */
  id: string
  /** Legend / tooltip label */
  name: string
  /** Colour (a CSS custom property reference, resolved by the browser) */
  color: string
  /** Value per x label; shorter arrays are treated as zero-padded */
  values: number[]
  /** Toggle state when the caller makes the legend interactive */
  active?: boolean
}

export interface MultiSeriesChartProps {
  labels: string[]
  series: MultiSeries[]
  height?: number
  /** Formatter for axis ticks and tooltips */
  formatValue?: (n: number) => string
  /** Tooltip heading, e.g. "输出 tokens" */
  valueLabel: string
  /** Makes the legend entries toggle their series (the caller owns the state) */
  onToggleSeries?: (id: string) => void
  ariaLabel?: string
  /**
   * Appended to the accessible name. The frame is focusable so the arrow keys
   * can drive the readout, and a focusable element has to say what it responds
   * to — otherwise the capability is invisible to the users who need it.
   */
  keyboardHint?: string
  className?: string
}

const W = CHART_W
const PAD = { left: 44, right: 16, top: 12, bottom: 26 } as const

/** Springs for the geometry and the crosshair — declared next to the gesture (DESIGN_SYSTEM §7). */
const GLIDE = { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 } as const
/** The crosshair's line fades toward both ends of the plot. */
const CROSSHAIR_GRADIENT = [
  { offset: 0, opacity: 0 },
  { offset: 0.25, opacity: 0.35 },
  { offset: 0.75, opacity: 0.35 },
  { offset: 1, opacity: 0 },
] as const
/** How much the curves right of the crosshair recede (mask darkness, 0–1). */
const RECEDE = 0.55
/** x labels closer than this to the crosshair hide behind its pill, in viewBox units. */
const PILL_CLEAR = 46

type AnimatedPoint = { x: MotionValue<number>; y: MotionValue<number> }
type PointTarget = { key: string; x: number; y: number }
const pointKey = (series: string, index: number) => JSON.stringify([series, index])

/**
 * One spring per coordinate, keyed by series and column. Paths read the same
 * values, so a data change morphs every curve together.
 */
function useAnimatedPoints(targets: PointTarget[], reduce: boolean): Map<string, AnimatedPoint> {
  const shape = targets.map((t) => t.key).join('\n')
  const create = (previous?: Map<string, AnimatedPoint>) =>
    new Map(
      targets.map((target) => [
        target.key,
        previous?.get(target.key) ?? { x: motionValue(target.x), y: motionValue(target.y) },
      ]),
    )
  const [stored, setStored] = useState(() => ({ shape, points: create() }))
  let points = stored.points
  if (stored.shape !== shape) {
    points = create(stored.points)
    setStored({ shape, points })
  }
  // Hover renders produce the same snapshot, so they never restart a spring.
  const snapshot = useMemo(() => JSON.stringify(targets), [targets])
  useLayoutEffect(() => {
    const next: PointTarget[] = JSON.parse(snapshot)
    const controls: ReturnType<typeof animate>[] = []
    for (const target of next) {
      const point = points.get(target.key)
      if (!point) continue
      for (const axis of ['x', 'y'] as const) {
        if (reduce) point[axis].jump(target[axis])
        else controls.push(animate(point[axis], target[axis], GLIDE))
      }
    }
    return () => {
      for (const control of controls) control.stop()
    }
  }, [snapshot, reduce, points])
  return points
}

/** One curve: its path derives from the animated points, so it reshapes with them. */
const Curve = memo(function Curve({
  color,
  points,
  dimmed,
}: {
  color: string
  points: (AnimatedPoint | null)[]
  dimmed: boolean
}) {
  const values = useMemo(() => points.flatMap((p) => (p ? [p.x, p.y] : [])), [points])
  // SVG geometry has to reshape with the data; no transform of the whole path can express it.
  const d = useTransform(values, (coords: number[]) => {
    const pts: PlotCoord[] = []
    let cursor = 0
    for (const p of points) if (p) pts.push({ x: coords[cursor++], y: coords[cursor++] })
    return smoothPath(pts)
  })
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinejoin="round"
      strokeLinecap="round"
      initial={false}
      animate={{ opacity: dimmed ? 0.25 : 1 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
    />
  )
})

export function MultiSeriesChart({
  labels,
  series,
  height = 260,
  formatValue,
  valueLabel,
  onToggleSeries,
  ariaLabel,
  keyboardHint,
  className,
}: MultiSeriesChartProps) {
  const fmt = formatValue ?? formatCompactValue
  const reduce = useReducedMotion() ?? false
  const [hover, setHover] = useState<number | null>(null)
  // Hover arrives at pointer rate; the chart only needs one state update per
  // frame. Coalesce to rAF and keep the latest index if the frame lands after
  // the event.
  const pendingHover = useRef<number | null>(null)
  const hoverRaf = useRef(0)
  const cancelHoverRaf = () => {
    if (hoverRaf.current) cancelAnimationFrame(hoverRaf.current)
    hoverRaf.current = 0
  }
  useEffect(() => cancelHoverRaf, [])
  // Before the empty-state return below: hooks may not sit behind an early exit
  const { keyboard, frameProps } = useChartKeyboard(labels.length, hover, setHover)
  // Keyed on a content signature rather than on the array identities: callers
  // rebuild `labels` on every render, and depending on it cleared the hover each
  // time — the tooltip never survived a frame. The intent is only to drop a
  // hover whose index would point at a different bucket after a refresh.
  const signature = `${labels.join('\u0000')}\u0001${series.map((s) => s.id).join('\u0000')}`
  useEffect(() => {
    setHover(null)
  }, [signature])

  const max = useMemo(() => {
    let m = 0
    for (const s of series) for (const v of s.values) if (v > m) m = v
    return m
  }, [series])

  const H = height
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const baselineY = PAD.top + innerH

  const ticks = niceTicks(max)
  const maxTick = ticks[ticks.length - 1] || 1
  const xAt = (i: number) =>
    labels.length === 1 ? PAD.left + innerW / 2 : PAD.left + (i / (labels.length - 1)) * innerW
  const yAt = (v: number) => baselineY - (v / maxTick) * innerH

  // Geometry targets exist even for the empty state so hook order never changes.
  // Memoised on the inputs that move a point: a hover re-renders the component
  // every few pixels, and rebuilding (and re-hashing) 200+ targets each time
  // was pure waste — the springs only ever act on real data changes.
  const targets = useMemo<PointTarget[]>(() => {
    const out: PointTarget[] = []
    for (const s of series) for (let i = 0; i < labels.length; i++) out.push({ key: pointKey(s.id, i), x: xAt(i), y: yAt(s.values[i] ?? 0) })
    return out
    // Geometry depends on `labels` only through its length, so the inline
    // arrays the caller rebuilds each render must not invalidate this memo.
  }, [series, labels.length, maxTick, innerH])
  const points = useAnimatedPoints(targets, reduce)
  // Stable per-series point arrays so the memoised Curve skips re-rendering on
  // hover-driven renders (the hover state lives in this component).
  const seriesPoints = useMemo(
    () => new Map(series.map((s) => [s.id, labels.map((_, i) => points.get(pointKey(s.id, i)) ?? null)])),
    [series, labels, points],
  )

  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const revealed = inView || reduce
  const clipId = useId()
  // Pill roll state lives up here: hooks may not sit behind the empty-state exit.
  const [lastShown, setLastShown] = useState<number | null>(null)
  const [pillDirection, setPillDirection] = useState(1)

  if (labels.length === 0 || series.length === 0) {
    return (
      <div role="img" aria-label={ariaLabel} className={cn('flex h-full min-h-[120px] items-center justify-center', className)}>
        <span className="text-xs text-subtle">&mdash;</span>
      </div>
    )
  }

  const legendItems: LegendItem[] = series.map((s) => ({
    id: s.id,
    label: s.name,
    color: s.color,
    shape: 'dot',
    onClick: onToggleSeries ? () => onToggleSeries(s.id) : undefined,
    active: s.active,
  }))

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const vbX = ((e.clientX - rect.left) / rect.width) * W
    let best = 0
    let bestDist = Infinity
    for (let i = 0; i < labels.length; i++) {
      const d = Math.abs(xAt(i) - vbX)
      if (d < bestDist) {
        bestDist = d
        best = i
      }
    }
    pendingHover.current = best
    if (hoverRaf.current === 0) {
      hoverRaf.current = requestAnimationFrame(() => {
        hoverRaf.current = 0
        setHover(pendingHover.current)
      })
    }
  }
  const clearHover = () => {
    cancelHoverRaf()
    pendingHover.current = null
    setHover(null)
  }

  // Rank rows at the hovered index (largest first), skipping series that were
  // idle that day — a wall of zeros hides the real mix. Ranked once and rendered
  // twice: the bubble needs the short name, which fits its width, while the
  // announcement needs the full id, since a screen reader has no width to fit
  // and an ellipsis is all a listener would hear.
  const activeRanked =
    hover == null
      ? []
      : series
          .map((s) => ({ id: s.id, name: s.name, color: s.color, value: s.values[hover] ?? 0 }))
          .filter((r) => r.value > 0)
          .sort((a, b) => b.value - a.value)
          .slice(0, 8)

  const activeRows: TooltipRow[] = activeRanked.map((r) => ({
    label: r.name,
    color: r.color,
    value: fmt(r.value),
    shape: 'dot' as const,
  }))

  // The crosshair marks the point a bubble describes. With nothing to show —
  // every series idle that day — it would point at empty space, so it follows
  // the bubble rather than the raw hover index.
  const shown = hover != null && activeRows.length > 0 ? hover : null
  const inspecting = shown != null
  const crossX = shown == null ? PAD.left : xAt(shown)
  const spring = reduce ? { duration: 0 } : GLIDE
  // The pill is 80 units wide; keep it inside the viewBox at both ends so the
  // first and last dates are not clipped by the svg's edge (the x labels
  // themselves already step aside the same way via textAnchor).
  const pillX = Math.min(Math.max(crossX, 40), W - 40)

  // Roll the pill's date up when moving right and down when moving left.
  if (shown !== lastShown) {
    if (shown != null && lastShown != null) setPillDirection(shown < lastShown ? -1 : 1)
    setLastShown(shown)
  }

  // Read out through a live region beside the plot rather than inside it: the
  // announcement is then one stable node whose text changes, instead of a node
  // that appears and disappears with the hovered point. The unit travels with
  // the numbers (the bubble shows it only as a footnote) and the separator is
  // the typographic one the KPI rows already use, so nothing needs translating.
  //
  // A day with no usage announces its position with a zero rather than going
  // silent: the bubble is suppressed there too, and silence would leave a
  // keyboard user unable to tell a working arrow key from a lost one.
  const announcement =
    keyboard && hover != null
      ? [
          labels[hover],
          valueLabel,
          ...(activeRanked.length > 0
            ? activeRanked.map((r) => `${r.id} ${fmt(r.value)}`)
            : ['0']),
        ]
          .filter(Boolean)
          .join(' · ')
      : ''

  return (
    <div className={cn('w-full', className)}>
      <ChartLegend items={legendItems} className="mb-1" />

      <div
        ref={ref}
        role="group"
        aria-label={[ariaLabel, keyboardHint].filter(Boolean).join(' · ') || undefined}
        {...frameProps}
        className="relative w-full outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          aria-hidden="true"
          className="block"
          onMouseMove={onMove}
          onMouseLeave={clearHover}
        >
          <defs>
            <clipPath id={`${clipId}-clip`}>
              <motion.rect
                x={0}
                y={-16}
                width={W}
                height={H + 32}
                style={{ originX: 0 }}
                initial={reduce ? false : { scaleX: 0 }}
                animate={{ scaleX: revealed ? 1 : 0 }}
                transition={{ duration: 0.7, ease: EASE_OUT }}
              />
            </clipPath>
            <linearGradient id={`${clipId}-cross`} x1="0" x2="0" y1={PAD.top} y2={baselineY} gradientUnits="userSpaceOnUse">
              {CROSSHAIR_GRADIENT.map((stop) => (
                <stop key={stop.offset} offset={stop.offset} stopColor="var(--color-foreground)" stopOpacity={stop.opacity} />
              ))}
            </linearGradient>
            {/* Everything right of the crosshair recedes, so the curves read "up to here".
                Mounted per inspection: it appears at the hovered column and only
                ever glides while the pointer keeps moving. A persistent rect
                would have to travel from the far left on every entry, and the
                dark region sweeping in ahead of the crosshair read as a flicker. */}
            <mask id={`${clipId}-recede`} maskUnits="userSpaceOnUse" x={0} y={-16} width={W} height={H + 32}>
              <rect x={0} y={-16} width={W} height={H + 32} fill="white" />
              <AnimatePresence>
                {inspecting ? (
                  <motion.rect
                    key="recede"
                    x={0}
                    y={-16}
                    width={W}
                    height={H + 32}
                    fill="black"
                    initial={{ x: crossX, opacity: 0 }}
                    animate={{ x: crossX, opacity: RECEDE }}
                    exit={{ opacity: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
                    transition={{ x: spring, opacity: { duration: 0.18, ease: EASE_OUT } }}
                  />
                ) : null}
              </AnimatePresence>
            </mask>
          </defs>

          {ticks.map((t, i) => {
            const y = r2(yAt(t))
            return (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="var(--color-border)" strokeOpacity={i === 0 ? 1 : 0.6} />
                <text x={PAD.left - 8} y={y + 3.5} textAnchor="end" fontSize={10} fill="var(--color-subtle)">
                  {fmt(t)}
                </text>
              </g>
            )
          })}

          <g mask={`url(#${clipId}-recede)`}>
            <motion.g clipPath={`url(#${clipId}-clip)`}>
              {/* Series switched off in the legend stay drawn but recede, so
                  the mix they belong to is still readable behind the selection. */}
              {series.map((s) => (
                <Curve
                  key={s.id}
                  color={s.color}
                  dimmed={s.active === false}
                  points={seriesPoints.get(s.id) ?? []}
                />
              ))}
            </motion.g>
          </g>

          {inspecting && (
            <>
              <motion.line
                y1={PAD.top}
                y2={baselineY}
                x1={0}
                x2={0}
                stroke={`url(#${clipId}-cross)`}
                initial={{ x: crossX, opacity: 0 }}
                animate={{ x: crossX, opacity: 1 }}
                transition={{ x: spring, opacity: { duration: 0.12 } }}
              />
              {series.map((s) => (
                <motion.g
                  key={`d-${s.id}`}
                  initial={{ x: crossX, y: yAt(s.values[shown!] ?? 0), opacity: 0, scale: 0.5 }}
                  animate={{ x: crossX, y: yAt(s.values[shown!] ?? 0), opacity: s.active === false ? 0.35 : 1, scale: 1 }}
                  transition={{ default: spring, opacity: { duration: 0.12 } }}
                >
                  <circle r={10} fill={s.color} opacity={0.18} />
                  <circle r={3.5} fill={s.color} stroke="var(--color-card)" strokeWidth={2} />
                </motion.g>
              ))}
            </>
          )}

          {labelIndexes(labels.length).map((i) => (
            <text
              key={`x-${i}`}
              x={r2(xAt(i))}
              y={H - 9}
              textAnchor={i === 0 ? 'start' : i === labels.length - 1 ? 'end' : 'middle'}
              fontSize={10}
              fill="var(--color-subtle)"
              // Step aside for the pill under the crosshair
              opacity={inspecting && Math.abs(xAt(i) - crossX) < PILL_CLEAR ? 0 : 1}
              style={{ transition: 'opacity 150ms' }}
            >
              {labels[i]}
            </text>
          ))}

          {/* The inspected date rides a pill that glides with the crosshair;
              its label rolls in the direction of travel. Clamped to the plot
              so the last column's date is not cut off at the right edge. */}
          {inspecting && (
            <motion.g initial={{ x: pillX, opacity: 0 }} animate={{ x: pillX, opacity: 1 }} transition={{ x: spring, opacity: { duration: 0.12 } }}>
              <g transform={`translate(0 ${H - 9})`}>
                <foreignObject x={-40} y={-11} width={80} height={16}>
                  <div className="flex h-[16px] items-center justify-center overflow-hidden">
                    <span className="rounded-full bg-foreground px-2 text-[10px] font-medium leading-4 text-card">
                      <motion.span
                        key={labels[shown!]}
                        className="block"
                        initial={{ y: reduce ? 0 : pillDirection * 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={reduce ? { duration: 0.12 } : GLIDE}
                      >
                        {labels[shown!]}
                      </motion.span>
                    </span>
                  </div>
                </foreignObject>
              </g>
            </motion.g>
          )}
        </svg>

        {shown != null && (
          <ChartTooltip
            title={labels[shown]!}
            rows={activeRows}
            note={activeRows.length === 1 ? valueLabel : undefined}
            {...tooltipAnchor(xAt(shown) / W, '6px')}
          />
        )}

        {/* Inside the frame on purpose. `sr-only` is absolutely positioned, so
            outside a positioned ancestor it resolves against the document and
            escapes the scrolling <main> — which stretched the page into a
            second scrollbar. */}
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </div>
    </div>
  )
}
