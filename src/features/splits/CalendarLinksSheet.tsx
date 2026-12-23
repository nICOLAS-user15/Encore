import { useState } from 'react'
import { useI18n } from '../../i18n/context'
import { useNow } from '../../lib/useNow'
import { ArrowRightIcon } from '../../ui/icons'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { MAX_WORKOUT_MINUTES } from '../workout/workoutStats'
import { calendarLinks, parseTimeOfDay, type CalendarRoutine } from './calendarLink'
import type { WeekPlan } from './schedule'

/** Where the form starts: 18:00, one hour long (the same as a past workout). */
const DEFAULT_START = '18:00'
const DEFAULT_MINUTES = 60

type CalendarLinksSheetProps = {
  open: boolean
  plan: WeekPlan
  routines: ReadonlyArray<CalendarRoutine>
  onClose: () => void
}

/**
 * "Adicionar ao Google Agenda" (week plan): the start time, the duration and one link per
 * planned day. Each link opens Google Calendar with a weekly event filled in; the user
 * saves it there. Nothing is stored and the app itself makes no request.
 */
export function CalendarLinksSheet({
  open,
  plan,
  routines,
  onClose,
}: CalendarLinksSheetProps) {
  const { t } = useI18n()
  return (
    <Sheet open={open} title={t.splits.calendar.title} onClose={onClose}>
      {/* Sheet only renders its content while open: the form starts fresh each time. */}
      <CalendarLinksForm plan={plan} routines={routines} />
    </Sheet>
  )
}

function CalendarLinksForm({
  plan,
  routines,
}: Pick<CalendarLinksSheetProps, 'plan' | 'routines'>) {
  const { t } = useI18n()
  // Minute precision is enough to know which day it is.
  const now = useNow(60_000)
  const [start, setStart] = useState(DEFAULT_START)
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES)
  // The days already opened, so the user does not lose their place coming back.
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set())

  const startMinutes = parseTimeOfDay(start)
  const links =
    startMinutes === null
      ? []
      : calendarLinks(plan, routines, { startMinutes, durationMinutes: minutes, now })

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted">{t.splits.calendar.hint}</p>
      <TextField
        type="time"
        label={t.splits.calendar.start}
        value={start}
        onChange={setStart}
      />
      <NumberStepper
        label={t.history.duration}
        unit={t.history.durationUnit}
        step={5}
        min={5}
        max={MAX_WORKOUT_MINUTES}
        value={minutes}
        onChange={setMinutes}
      />
      <ul className="flex flex-col gap-2">
        {links.map((link) => (
          <li key={link.weekday}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpened((before) => new Set(before).add(link.weekday))}
              className="flex min-h-14 items-center gap-3 rounded-sm border border-line-strong px-4 py-2 hover:border-text active:border-text"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg leading-tight font-semibold">
                  {t.splits.schedule.days[link.weekday]}
                </span>
                <span className="block break-words text-sm text-muted">
                  {link.routineName}
                </span>
              </span>
              {opened.has(link.weekday) && (
                <span className="shrink-0 text-xs font-medium text-muted">
                  {t.splits.calendar.opened}
                </span>
              )}
              <span className="shrink-0 text-muted [&>svg]:size-5">
                <ArrowRightIcon />
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t.splits.calendar.changed}</p>
    </div>
  )
}
