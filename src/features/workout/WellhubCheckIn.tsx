import type { CSSProperties } from 'react'
import { useI18n } from '../../i18n/context'
import { ExternalLinkRow } from '../../ui/ExternalLinkRow'
import { CheckIcon } from '../../ui/icons'
import { wellhubLink } from './wellhub'

type WellhubCheckInProps = {
  className?: string
  style?: CSSProperties
}

/**
 * The Wellhub check-in, under the workout to start (Settings → "Durante o treino", off by
 * default). It only OPENS the Wellhub app, where the check-in is made: Encore sends nothing.
 */
export function WellhubCheckIn({ className, style }: WellhubCheckInProps) {
  const { t } = useI18n()
  const { url, newTab } = wellhubLink(navigator.userAgent)

  return (
    <ExternalLinkRow
      href={url}
      newTab={newTab}
      icon={<CheckIcon />}
      title={t.workout.wellhubCheckIn}
      hint={t.workout.wellhubCheckInHint}
      className={className}
      style={style}
    />
  )
}
