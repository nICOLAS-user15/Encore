import { useState } from 'react'
import { db } from '../../db/db'
import type { ID, Split } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { cn } from '../../lib/cn'
import { useNow } from '../../lib/useNow'
import { Card } from '../../ui/Card'
import { ChevronRightIcon } from '../../ui/icons'
import { Sheet } from '../../ui/Sheet'
import { useAction } from '../../ui/toastContext'
import { DAYS_IN_WEEK, planOf, weekdayIndex } from './schedule'
import { setScheduleDay } from './splitActions'

type WeekPlanCardProps = {
  split: Split
  /** The routines of the split, in order: the choices of each day. */
  routines: ReadonlyArray<{ id: ID; name: string }>
}

/**
 * The week of a split, always visible on the Routines tab: one row per day (Monday first)
 * with its routine or "Descanso". Tapping a day opens the choices as big buttons, and
 * picking one saves right away (no "Salvar": nothing typed can be lost).
 */
export function WeekPlanCard({ split, routines }: WeekPlanCardProps) {
  const { t } = useI18n()
  const run = useAction()
  // Minute precision is enough to know which day it is.
  const now = useNow(60_000)
  const today = weekdayIndex(now)
  const [editingDay, setEditingDay] = useState<number | null>(null)

  const plan =
    planOf(
      split.schedule,
      routines.map((routine) => routine.id),
    ) ?? Array.from({ length: DAYS_IN_WEEK }, () => null)
  const hasPlan = plan.some((id) => id !== null)
  const nameOf = (id: ID | null) =>
    routines.find((routine) => routine.id === id)?.name ?? t.splits.schedule.rest

  function choose(routineId: ID | null) {
    const weekday = editingDay
    setEditingDay(null)
    if (weekday !== null) {
      void run(() => setScheduleDay(db, split.id, weekday, routineId))
    }
  }

  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-display text-2xl leading-tight font-bold uppercase">
        {t.splits.schedule.title}
      </h2>
      <p className="text-sm text-muted">
        {hasPlan ? t.splits.schedule.hint : t.splits.schedule.none}
      </p>
      <ol className="flex flex-col">
        {t.splits.schedule.days.map((day, weekday) => {
          const routineId = plan[weekday]
          return (
            <li key={day} className="border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => setEditingDay(weekday)}
                aria-label={t.splits.schedule.dayLabel(day, nameOf(routineId))}
                className="flex min-h-12 w-full items-center gap-3 text-left active:bg-surface-high"
              >
                <span className="w-24 shrink-0 font-display text-lg leading-tight font-semibold">
                  {day}
                  {weekday === today && (
                    <span className="block font-sans text-xs font-medium text-muted">
                      {t.splits.schedule.today}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    routineId === null ? 'text-muted' : 'font-semibold',
                  )}
                >
                  {nameOf(routineId)}
                </span>
                <span className="shrink-0 text-muted [&>svg]:size-5">
                  <ChevronRightIcon />
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <Sheet
        open={editingDay !== null}
        title={editingDay === null ? '' : t.splits.schedule.days[editingDay]}
        onClose={() => setEditingDay(null)}
      >
        {editingDay !== null && (
          <div role="group" className="flex flex-col gap-2">
            {[...routines, { id: null, name: t.splits.schedule.rest }].map((option) => {
              const selected = plan[editingDay] === option.id
              return (
                <button
                  key={option.id ?? 'rest'}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => choose(option.id)}
                  className={cn(
                    'min-h-14 rounded-sm border px-4 text-left font-display text-xl font-bold',
                    // Chosen = inverted colors (no accent: it is not the screen's main action).
                    selected
                      ? 'border-text bg-text text-background'
                      : 'border-line-strong text-text active:border-text',
                  )}
                >
                  {option.name}
                </button>
              )
            })}
          </div>
        )}
      </Sheet>
    </Card>
  )
}
