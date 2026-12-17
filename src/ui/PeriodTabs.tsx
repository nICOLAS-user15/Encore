import { useI18n } from '../i18n/context'
import { PERIODS, type Period } from '../lib/period'
import { ChoiceButton } from './ChoiceButton'

type PeriodTabsProps = {
  value: Period
  onChange: (period: Period) => void
}

/** 3M / 1A / Tudo above a chart. Selected = inverted colors (no accent: not an action). */
export function PeriodTabs({ value, onChange }: PeriodTabsProps) {
  const { t } = useI18n()
  return (
    <div
      role="group"
      aria-label={t.common.period.label}
      className="grid grid-cols-3 gap-1 lg:max-w-sm"
    >
      {PERIODS.map((period) => (
        <ChoiceButton
          key={period}
          selected={value === period}
          // The accessible name keeps the visible abbreviation ("3M: Últimos 3 meses").
          label={
            t.common.period.short[period] === t.common.period.names[period]
              ? undefined
              : `${t.common.period.short[period]}: ${t.common.period.names[period]}`
          }
          onClick={() => onChange(period)}
        >
          {t.common.period.short[period]}
        </ChoiceButton>
      ))}
    </div>
  )
}
