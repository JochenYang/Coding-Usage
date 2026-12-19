import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { DigitSwap } from '@/components/beui/digit-swap'
import { cn } from '@/lib/cn'
import { EASE_OUT } from '@/lib/ease'
import { formatCompactValue } from '@/lib/format'
import { useHoverCapable } from '@/lib/hooks/use-hover-capable'

/** One slice of the donut chart */
export interface DonutSegment {
  label: string
  value: number
  color: string
}

export interface DonutChartProps {
  /** Slices to render; order defines the drawing order around the ring */
  segments: DonutSegment[]
  /** Outer size of the square SVG in px (default 168) */
  size?: number
  /** Ring stroke width in px (default 16) */
  thickness?: number
  /** Big number rendered in the donut hole when nothing is focused */
  centerValue: string
  /** Small caption under centerValue when nothing is focused */
  centerLabel?: string
  /** Optional formatter for legend and focused-center values (defaults to formatCompactValue) */
  formatValue?: (n: number) => string
  /** Render the legend list next to the ring (default true) */
  showLegend?: boolean
  /**
   * Print the slice's value before its share, as "3B 63%" (default), or the
   * percentage alone for a card too narrow for both.
   */
  legendValue?: boolean
  /** Ring above and legend below (vertical), or side by side (default) */
  orientation?: 'horizontal' | 'vertical'
  /** Extra classes appended to the outer wrapper */
  className?: string
}

/*
 * Ring geometry in a fixed 200 × 200 viewBox; `size` only scales the box.
 * Segments are round-capped arcs laid clockwise from 12 o'clock, each shortened
 * by half the gap plus its own cap so neighbouring pills keep an even gap. An
 * arc too small for its caps collapses to a dot (a 2 % slice still shows).
 * Modelled on beui.dev/charts/donut-chart.
 */
const VIEW = 200
const CENTER = VIEW / 2
const GAP_DEG = 2.5
/**
 * Scale around the ring's centre rather than each arc's own box. `view-box`
 * is what makes the browser measure percentages against the SVG viewBox;
 * motion then forces `transform-origin: 50% 50%` on any transformed SVG
 * element (it overwrites whatever `transformOrigin` the style carried), which
 * in this square 200 × 200 viewBox is the ring centre. A non-square viewBox
 * would need the origin set through motion's `originX`/`originY` instead.
 */
const RING_ORIGIN = { transformBox: 'view-box' } as const
/** Pop of the focused segment; everything animates transform and opacity. */
const FOCUS_SCALE = 1.05
/** Spring for the focus pop — lives here, next to its gesture (DESIGN_SYSTEM §7). */
const FOCUS_SPRING = { type: 'spring', stiffness: 360, damping: 32, mass: 0.6 } as const

interface Placed extends DonutSegment {
  /** Share of the total, 0–1 */
  share: number
  /** Centerline arc path in the viewBox */
  path: string
  /** Stable key for React and for the focus state */
  key: string
}

const point = (radius: number, degrees: number): [number, number] => {
  const radians = (degrees * Math.PI) / 180
  return [CENTER + radius * Math.sin(radians), CENTER - radius * Math.cos(radians)]
}

function placeSegments(segments: DonutSegment[], radius: number, thickness: number): Placed[] {
  const valid = segments.filter((s) => Number.isFinite(s.value) && s.value > 0)
  const total = valid.reduce((sum, s) => sum + s.value, 0)
  const capDegrees = (thickness / 2 / radius) * (180 / Math.PI)
  const single = valid.length === 1
  let cursor = 0
  return valid.map((segment, index) => {
    const share = total ? segment.value / total : 0
    const sweep = share * 360
    const inset = single ? 0 : GAP_DEG / 2 + capDegrees
    const start = cursor + inset
    const end = Math.max(start + 0.01, cursor + sweep - inset)
    cursor += sweep
    let path: string
    if (single) {
      // A full ring needs two half arcs; one arc cannot start and end together.
      const [x1, y1] = point(radius, 0)
      const [x2, y2] = point(radius, 180)
      path = `M ${x1} ${y1} A ${radius} ${radius} 0 1 1 ${x2} ${y2} A ${radius} ${radius} 0 1 1 ${x1} ${y1}`
    } else {
      const [x1, y1] = point(radius, start)
      const [x2, y2] = point(radius, end)
      path = `M ${x1} ${y1} A ${radius} ${radius} 0 ${end - start > 180 ? 1 : 0} 1 ${x2} ${y2}`
    }
    return { ...segment, share, path, key: `${segment.label}-${index}` }
  })
}

/**
 * Donut chart with rounded, gapped slices, an HTML legend and a linked focus:
 * hovering or focusing a slice (on the ring or in the legend) pops it out,
 * fades the rest, and swaps the centre readout to that slice. The ring sweeps
 * in the first time it scrolls into view. Reduced motion shows everything in
 * place and changes emphasis without easing.
 */
export function DonutChart({
  segments,
  size = 168,
  thickness = 16,
  centerValue,
  centerLabel,
  formatValue,
  showLegend = true,
  legendValue = true,
  orientation = 'horizontal',
  className,
}: DonutChartProps) {
  const fmt = formatValue ?? formatCompactValue
  const reduce = useReducedMotion() ?? false
  const canHover = useHoverCapable()
  // Ring thickness is specified in on-screen px; convert to viewBox units so
  // the stroke keeps its proportion when the box is scaled by `size`.
  const stroke = (thickness / size) * VIEW
  const radius = 100 - stroke / 2 - 8
  const placed = useMemo(() => placeSegments(segments, radius, stroke), [segments, radius, stroke])
  const total = placed.reduce((sum, s) => sum + s.value, 0)
  const [focusedKey, setFocusedKey] = useState<string | null>(null)
  // The ranking behind `segments` is re-sorted on every refresh, so the key
  // being hovered or focused can vanish mid-gesture (a provider dropping out
  // of the top N). The node that held the focus is unmounted by then and
  // never fires pointerleave/blur, so the raw state would stay stale: the
  // whole ring would dim with nothing highlighted, and the legend's single
  // tab stop would sit on a row that no longer exists. Resolve it here.
  const activeKey = focusedKey !== null && placed.some((s) => s.key === focusedKey) ? focusedKey : null
  const active = placed.find((s) => s.key === activeKey) ?? null
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.4 })
  const shown = reduce || inView
  // Stagger segments only for the first sweep, not when emphasis clears.
  const [entered, setEntered] = useState(false)

  const centerValueNumber = active ? active.value : total
  // Roll digits in the direction the value moved, adjusted during render so
  // the first frame of a change already rolls the right way.
  const [previous, setPrevious] = useState(centerValueNumber)
  const [direction, setDirection] = useState<'up' | 'down'>('up')
  if (centerValueNumber !== previous) {
    setPrevious(centerValueNumber)
    setDirection(centerValueNumber > previous ? 'up' : 'down')
  }

  const legendRef = useRef<HTMLUListElement>(null)
  // Roving tabindex: one tab stop for the whole legend, arrows move between rows.
  const tabStop = activeKey ?? placed[0]?.key ?? null
  const onLegendKeyDown = (index: number) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const rows = legendRef.current?.querySelectorAll<HTMLButtonElement>('[data-donut-legend]')
    rows?.[(index + step + placed.length) % placed.length]?.focus()
  }

  return (
    <div
      className={cn(
        'flex gap-6',
        orientation === 'vertical' ? 'w-full flex-col items-center' : 'items-center',
        className,
      )}
    >
      <div ref={ref} className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${VIEW} ${VIEW}`} width={size} height={size} aria-hidden="true" className="overflow-visible">
          {/* Track under the ring: what an empty chart shows, and the gap colour */}
          <circle cx={CENTER} cy={CENTER} r={radius} fill="none" stroke="var(--color-border)" strokeWidth={stroke} opacity={0.6} />
          <motion.g
            style={RING_ORIGIN}
            initial={reduce ? false : { rotate: -90, scale: 0.88, opacity: 0 }}
            animate={shown ? { rotate: 0, scale: 1, opacity: 1 } : undefined}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            onAnimationComplete={() => setEntered(true)}
          >
            {placed.map((segment, index) => {
              const focused = activeKey === segment.key
              const dimmed = activeKey !== null && !focused
              return (
                <motion.path
                  key={segment.key}
                  d={segment.path}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={stroke}
                  strokeLinecap="round"
                  style={RING_ORIGIN}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={shown ? { opacity: dimmed ? 0.3 : 1, scale: focused ? FOCUS_SCALE : 1 } : undefined}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : {
                          opacity: { duration: 0.4, ease: EASE_OUT, delay: entered ? 0 : 0.04 + index * 0.03 },
                          scale: FOCUS_SPRING,
                        }
                  }
                  pointerEvents="none"
                />
              )
            })}
          </motion.g>
          {/* Static, slightly wider hit arcs own hover. They never scale, so the
              pointer stays on the same segment while its visual pops. */}
          <g>
            {placed.map((segment) => (
              <path
                key={segment.key}
                d={segment.path}
                fill="none"
                stroke="transparent"
                strokeWidth={stroke + 8}
                strokeLinecap="round"
                pointerEvents={shown ? 'stroke' : 'none'}
                className="cursor-pointer"
                onPointerEnter={canHover ? () => setFocusedKey(segment.key) : undefined}
                onPointerLeave={canHover ? () => setFocusedKey(null) : undefined}
              />
            ))}
          </g>
        </svg>
        {/* pointer-events-none keeps the hit arcs reachable. The hole is only
            as wide as the ring allows, so the focused caption carries the name
            alone — its share is already the bolded figure on the highlighted
            legend row, and "name · share" does not fit a 124 px ring. */}
        <div aria-live="polite" className="pointer-events-none absolute inset-y-0 inset-x-0 mx-auto flex max-w-[64%] flex-col items-center justify-center text-center">
          <div className="text-xl font-semibold tabular-nums text-foreground">
            {active ? <DigitSwap value={fmt(active.value)} direction={direction} /> : centerValue}
          </div>
          <div className="relative mt-0.5 h-4 w-full overflow-hidden">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={active?.key ?? 'total'}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: '100%' }}
                animate={{ opacity: 1, y: '0%' }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: '-100%' }}
                transition={{ duration: reduce ? 0.12 : 0.22, ease: EASE_OUT }}
                className="flex items-center justify-center gap-1.5 text-[11px] leading-4 text-muted-foreground"
              >
                {active ? (
                  <>
                    <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: active.color }} />
                    <span className="truncate">{active.label}</span>
                  </>
                ) : (
                  <span className="truncate">{centerLabel}</span>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {showLegend && placed.length > 0 && (
        <ul
          ref={legendRef}
          className={cn('min-w-0 space-y-1', orientation === 'vertical' ? 'w-full flex-1' : 'flex-1')}
        >
          {placed.map((s, i) => {
            const focused = activeKey === s.key
            const percent = Math.round(s.share * 100)
            return (
              <li key={s.key}>
                <button
                  type="button"
                  data-no-press
                  data-donut-legend
                  tabIndex={tabStop === s.key ? 0 : -1}
                  aria-label={`${s.label}: ${percent}% (${fmt(s.value)})`}
                  onPointerEnter={canHover ? () => setFocusedKey(s.key) : undefined}
                  onPointerLeave={canHover ? () => setFocusedKey(null) : undefined}
                  onFocus={() => setFocusedKey(s.key)}
                  onBlur={() => setFocusedKey(null)}
                  onKeyDown={onLegendKeyDown(i)}
                  className={cn(
                    'w-full rounded-lg px-2 py-1.5 text-left outline-none transition-colors duration-150',
                    'focus-visible:ring-2 focus-visible:ring-accent/60',
                    focused ? 'bg-muted' : 'hover:bg-muted/60 active:bg-muted',
                  )}
                >
                  <span className="flex items-center gap-2 text-xs">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                    <span className="min-w-0 flex-1 truncate text-foreground">{s.label}</span>
                    {legendValue ? (
                      // The value, then the share it stands for: "3B 63%". Both
                      // columns are fixed-width so the figures line up down the list.
                      <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                        <span className="min-w-[3.25rem] text-right text-muted-foreground">{fmt(s.value)}</span>
                        <span className="w-8 text-right font-medium text-foreground">{percent}%</span>
                      </span>
                    ) : (
                      <span className="shrink-0 tabular-nums text-muted-foreground">{percent}%</span>
                    )}
                  </span>
                  {/* Share bar: a second, glanceable encoding of the slice size.
                      Only while the legend stays short — the card is as tall as
                      its neighbours, and seven bar-rows (~290 px) would push
                      the whole row taller than the cards beside it. */}
                  {placed.length <= 4 && (
                    <span aria-hidden="true" className="ml-4.5 mt-1 block h-0.5 overflow-hidden rounded-full bg-muted">
                      <motion.span
                        className="block h-full origin-left rounded-full"
                        style={{ backgroundColor: s.color }}
                        initial={reduce ? false : { scaleX: 0 }}
                        animate={{ scaleX: shown ? s.share : 0 }}
                        transition={reduce ? { duration: 0 } : { ...FOCUS_SPRING, delay: entered ? 0 : 0.08 + i * 0.03 }}
                      />
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
