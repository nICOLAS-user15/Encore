type LineChartProps = {
  /** Values in chronological order (one per session). Needs at least 2. */
  values: number[]
  /** Text for the axis labels (e.g. "95 kg"). */
  formatValue: (value: number) => string
  /** What the chart shows, for screen readers (e.g. "1RM: from 80 to 95 kg in 6 sessions"). */
  label: string
  /** Text under the chart's left and right ends (the first and last dates). */
  ends?: [string, string]
  /**
   * The value that is a personal record (exercise progress): its point gets the accent, the
   * only red in the chart. `min` where less is better (help in an assisted exercise). Absent
   * where neither end is an achievement (body weight).
   */
  highlight?: 'max' | 'min'
}

// Drawing space (SVG user units). The SVG stretches to the card width.
const WIDTH = 320
const HEIGHT = 120
const PAD = { top: 10, right: 12, bottom: 10, left: 12 }

/**
 * Small line chart, drawn by hand in SVG: no chart library (it would add ~100 kB to an
 * offline-first bundle to draw one line). Points are evenly spaced (one per session, not
 * per calendar day). The line is in the text colour: red is for the screen's action and
 * records, so only the record point (with `highlight`) is red. The labels (highest,
 * lowest, first and last date) are HTML around the SVG, not inside it: inside, they
 * scaled down with the drawing (under 10px on a 320px phone) and sat on the points.
 */
export function LineChart({
  values,
  formatValue,
  label,
  ends,
  highlight,
}: LineChartProps) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  // A flat line (same value every time) still needs a range to be drawn in the middle.
  const span = max - min || 1
  const innerWidth = WIDTH - PAD.left - PAD.right
  const innerHeight = HEIGHT - PAD.top - PAD.bottom

  const points = values.map((value, index) => ({
    value,
    x:
      PAD.left +
      (values.length === 1 ? innerWidth / 2 : (index / (values.length - 1)) * innerWidth),
    y: PAD.top + innerHeight - ((value - min) / span) * innerHeight,
  }))
  const last = points[points.length - 1]
  // The first time the best value was reached is the record.
  const best = highlight === 'min' ? min : max
  const record = highlight ? points.find((point) => point.value === best) : undefined

  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs font-semibold text-muted tabular-nums">{formatValue(max)}</p>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={label}
        className="h-auto w-full overflow-visible"
      >
        {/* Guides at the highest and lowest values. */}
        {[PAD.top, PAD.top + innerHeight].map((y) => (
          <line
            key={y}
            x1={PAD.left}
            x2={WIDTH - PAD.right}
            y1={y}
            y2={y}
            className="stroke-line"
            strokeWidth={1}
            strokeDasharray="3 4"
          />
        ))}

        <polyline
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
          fill="none"
          className="stroke-text"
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
            className="fill-background stroke-text"
            strokeWidth={2}
          />
        ))}
        {/* The most recent session: a filled point. */}
        <circle cx={last.x} cy={last.y} r={5} className="fill-text" />
        {record && (
          <>
            <circle
              cx={record.x}
              cy={record.y}
              r={9}
              className="fill-accent-bright opacity-20"
            />
            <circle cx={record.x} cy={record.y} r={5} className="fill-accent-bright" />
          </>
        )}
      </svg>
      {max !== min && (
        <p className="text-xs font-semibold text-muted tabular-nums">
          {formatValue(min)}
        </p>
      )}
      {ends && (
        <p className="flex justify-between gap-3 text-xs text-muted">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </p>
      )}
    </div>
  )
}
