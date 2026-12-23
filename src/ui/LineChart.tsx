import { cn } from '../lib/cn'
import { ChartTip } from './ChartTip'
import { useChartPointer } from './useChartPointer'
import { useElementWidth } from './useElementWidth'
import { useReveal } from './useReveal'

type LineChartProps = {
  /** Values in chronological order (one per session). Needs at least 2. */
  values: number[]
  /** Text for the axis labels (e.g. "95 kg"). */
  formatValue: (value: number) => string
  /** What the chart shows, for screen readers (e.g. "1RM: from 80 to 95 kg in 6 sessions"). */
  label: string
  /**
   * The date of each value, already formatted: the first and the last go under the chart's
   * ends, and each one shows with its value when pointed at.
   */
  dates: string[]
  /**
   * The value that is a personal record (exercise progress): its point gets the accent, the
   * only red in the chart. `min` where less is better (help in an assisted exercise). Absent
   * where neither end is an achievement (body weight).
   */
  highlight?: 'max' | 'min'
  /**
   * A value to reach (the exercise's goal): a dashed line across the chart, which grows to
   * fit it. `label` ("Meta: 100 kg") takes the place of the highest value over the chart
   * while the goal is above every point.
   */
  goal?: { value: number; label: string }
}

/** Until the chart is measured (and in tests): a phone. */
const DEFAULT_WIDTH = 320
/** Taller with the width, but never so tall that one chart fills a monitor. */
const MIN_HEIGHT = 120
const MAX_HEIGHT = 240
const PAD = { top: 10, right: 12, bottom: 10, left: 12 }
/** The line takes 600ms (`animate-draw`): each point shows up as it passes by. */
const DRAW_MS = 600

/**
 * Small line chart, drawn by hand in SVG: no chart library (it would add ~100 kB to an
 * offline-first bundle to draw one line). Points are evenly spaced (one per session, not
 * per calendar day). It is drawn at its real size (1 unit = 1 pixel), so lines and points
 * keep their thickness on a monitor. Pointing at it (mouse or finger) shows the value and
 * the date of the nearest point. The line is in the text colour: red is for the screen's action and
 * records, so only the record point (with `highlight`) is red. The labels (highest,
 * lowest, first and last date) are HTML around the SVG, not inside it: inside, they
 * scaled down with the drawing (under 10px on a 320px phone) and sat on the points.
 */
export function LineChart({
  values,
  formatValue,
  label,
  dates,
  highlight,
  goal,
}: LineChartProps) {
  const [measureRef, width] = useElementWidth(DEFAULT_WIDTH)
  const reveal = useReveal()
  const height = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, width * 0.375)))
  const min = Math.min(...values)
  const max = Math.max(...values)
  // The scale goes up to the goal, so the distance still to cover can be seen.
  const top = goal ? Math.max(max, goal.value) : max
  const bottom = goal ? Math.min(min, goal.value) : min
  // A flat line (same value every time) still needs a range to be drawn in the middle.
  const span = top - bottom || 1
  const innerWidth = width - PAD.left - PAD.right
  const innerHeight = height - PAD.top - PAD.bottom

  const points = values.map((value, index) => ({
    value,
    x:
      PAD.left +
      (values.length === 1 ? innerWidth / 2 : (index / (values.length - 1)) * innerWidth),
    y: PAD.top + innerHeight - ((value - bottom) / span) * innerHeight,
  }))
  const goalY = goal
    ? PAD.top + innerHeight - ((goal.value - bottom) / span) * innerHeight
    : null
  const last = points[points.length - 1]
  // The first time the best value was reached is the record.
  const best = highlight === 'min' ? min : max
  const record = highlight ? points.find((point) => point.value === best) : undefined

  const delayOf = (x: number) =>
    `${Math.round(((x - PAD.left) / innerWidth) * DRAW_MS)}ms`

  const { active, chartProps } = useChartPointer((position) => {
    const along = (position * width - PAD.left) / innerWidth
    const index = Math.round(along * (values.length - 1))
    return Math.min(values.length - 1, Math.max(0, index))
  })
  // The period may have changed since the finger left: that point may no longer exist.
  const pointed = active === null ? undefined : points[active]

  return (
    // Other values (another period, a new measurement) are another drawing: it draws again.
    <div ref={measureRef} key={values.join(' ')} className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-muted tabular-nums">
        {goal && goal.value >= max ? goal.label : formatValue(max)}
      </p>
      <div {...chartProps} className="relative cursor-crosshair touch-pan-y">
        <svg
          {...reveal}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={label}
          className="block h-auto w-full overflow-visible"
        >
          {/* Guides at the highest and lowest values. */}
          {[PAD.top, PAD.top + innerHeight].map((y) => (
            <line
              key={y}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y}
              y2={y}
              className="stroke-line"
              strokeWidth={1}
              strokeDasharray="3 4"
            />
          ))}

          {/* The goal: longer dashes and a stronger line than the guides, still not the accent. */}
          {goalY !== null && (
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={goalY}
              y2={goalY}
              className="stroke-muted"
              strokeWidth={1.5}
              strokeDasharray="8 5"
            />
          )}

          <polyline
            pathLength={1}
            points={points.map((point) => `${point.x},${point.y}`).join(' ')}
            fill="none"
            className="animate-draw stroke-text"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((point, index) => (
            <circle
              key={index}
              cx={point.x}
              cy={point.y}
              r={3}
              className="origin-center animate-pop fill-background stroke-text transform-fill"
              style={{ animationDelay: delayOf(point.x) }}
              strokeWidth={2}
            />
          ))}
          {/* The most recent session: a filled point. */}
          <circle
            cx={last.x}
            cy={last.y}
            r={5}
            className="origin-center animate-pop fill-text transform-fill"
            style={{ animationDelay: delayOf(last.x) }}
          />
          {record && (
            <g
              className="origin-center animate-pop transform-fill"
              style={{ animationDelay: delayOf(record.x) }}
            >
              <circle
                cx={record.x}
                cy={record.y}
                r={9}
                className="fill-accent-bright opacity-20"
              />
              <circle cx={record.x} cy={record.y} r={5} className="fill-accent-bright" />
            </g>
          )}
          {pointed && (
            <>
              <line
                x1={pointed.x}
                x2={pointed.x}
                y1={PAD.top}
                y2={height - PAD.bottom}
                className="stroke-line-strong"
                strokeWidth={1}
              />
              <circle
                cx={pointed.x}
                cy={pointed.y}
                r={6}
                className={cn(
                  'stroke-text',
                  pointed === record ? 'fill-accent-bright' : 'fill-text',
                )}
                strokeWidth={2}
              />
            </>
          )}
        </svg>
        {pointed && active !== null && (
          <ChartTip
            value={formatValue(pointed.value)}
            when={dates[active]}
            position={pointed.x / width}
            top={pointed.y}
          />
        )}
      </div>
      {top !== bottom && (
        <p className="text-xs font-semibold text-muted tabular-nums">
          {formatValue(bottom)}
        </p>
      )}
      <p className="flex justify-between gap-3 text-xs text-muted">
        <span>{dates[0]}</span>
        <span>{dates[dates.length - 1]}</span>
      </p>
    </div>
  )
}
