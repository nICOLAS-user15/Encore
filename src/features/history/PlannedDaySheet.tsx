import { useI18n } from '../../i18n/context'
import { useNow } from '../../lib/useNow'
import { ExternalLinkRow } from '../../ui/ExternalLinkRow'
import { BarbellIcon, CalendarIcon } from '../../ui/icons'
import { NavRow } from '../../ui/NavRow'
import { Sheet } from '../../ui/Sheet'
import { SkeletonList } from '../../ui/Skeleton'
import { workoutLinkOn } from '../splits/calendarLink'
import { weekdayIndex } from '../splits/schedule'
import { useCalendarRoutines } from '../splits/useCalendarRoutines'

type PlannedDaySheetProps = {
  /** The day chosen in the calendar (today or later); `null` = closed. */
  day: Date | null
  onClose: () => void
}

/**
 * A day ahead chosen in the History calendar: the workout the week plan of the chosen split
 * puts on that weekday, with "Adicionar ao Google Agenda" for THAT date. A rest day (or a
 * split without a plan) offers the split's routines instead, and a planned day offers the
 * others below it (swapping a day is common).
 *
 * Like the link on the week plan, each one is a plain link to Google's "create event"
 * page: the app makes no request and never knows whether the event was saved. Nothing
 * here changes the week plan.
 */
export function PlannedDaySheet({ day, onClose }: PlannedDaySheetProps) {
  const { format } = useI18n()
  return (
    <Sheet
      open={day !== null}
      title={day ? format.longDate(day.getTime()) : ''}
      onClose={onClose}
    >
      {day && <PlannedDay day={day} />}
    </Sheet>
  )
}

function PlannedDay({ day }: { day: Date }) {
  const { t } = useI18n()
  // Minute precision: only today's event depends on the hour.
  const now = useNow(60_000)
  const data = useCalendarRoutines()
  if (!data) {
    return <SkeletonList count={2} />
  }
  const { routines, plan } = data
  if (routines.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">{t.history.planned.noRoutines}</p>
        <NavRow to="/rotinas">{t.history.planned.toRoutines}</NavRow>
      </div>
    )
  }
  const plannedId = plan ? plan[weekdayIndex(day.getTime())] : null
  const planned = routines.find((routine) => routine.id === plannedId)
  const others = routines.filter((routine) => routine !== planned)

  return (
    <div className="flex flex-col gap-5">
      {planned ? (
        <section className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-muted">{t.history.planned.label}</p>
            <h3 className="font-display text-3xl leading-tight font-bold break-words uppercase">
              {planned.name}
            </h3>
          </div>
          {planned.exercises && planned.exercises.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm text-muted">
              {planned.exercises.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          )}
          <ExternalLinkRow
            href={workoutLinkOn(planned, day, now)}
            icon={<CalendarIcon />}
            title={t.splits.calendar.button}
            hint={t.history.planned.addHint}
          />
        </section>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            {plan ? t.history.planned.rest : t.history.planned.noPlan}
          </p>
          {!plan && <NavRow to="/rotinas">{t.history.planned.setUpPlan}</NavRow>}
        </div>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-muted">
            {planned ? t.history.planned.other : t.history.planned.choose}
          </h3>
          <ul className="flex flex-col gap-2">
            {others.map((routine) => (
              <li key={routine.id}>
                <ExternalLinkRow
                  href={workoutLinkOn(routine, day, now)}
                  icon={<BarbellIcon />}
                  title={routine.name}
                  hint={t.splits.calendar.button}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
