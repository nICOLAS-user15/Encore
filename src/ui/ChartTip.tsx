type ChartTipProps = {
  value: string
  /** When it was (a date or a week). */
  when: string
  /** Horizontal position of the point, from 0 (left edge) to 1 (right edge). */
  position: number
  /** Distance from the top of the chart to the point, in pixels. */
  top: number
}

/**
 * The value of one point of a chart, over it. Hidden from screen readers: it only exists
 * while pointing, and every chart already has a summary in its label.
 */
export function ChartTip({ value, when, position, top }: ChartTipProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute animate-fade-in z-10 rounded-sm border border-line bg-surface-high px-2 py-1 text-center whitespace-nowrap shadow-raised"
      style={{
        left: `${position * 100}%`,
        top: top - 12,
        // At the left edge it opens to the right, at the right edge to the left: never outside.
        transform: `translate(-${position * 100}%, -100%)`,
      }}
    >
      <p className="font-display text-base leading-tight font-bold tabular-nums">
        {value}
      </p>
      <p className="text-xs text-muted">{when}</p>
    </div>
  )
}
