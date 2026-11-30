import { useId, useState } from 'react'
import type { ID, Split } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { db } from '../../db/db'
import { Button } from '../../ui/Button'
import { Sheet } from '../../ui/Sheet'
import { useAction } from '../../ui/toastContext'
import { DAYS_IN_WEEK, planOf, type WeekPlan } from './schedule'
import { setSplitSchedule } from './splitActions'

type ScheduleSheetProps = {
  /** The split whose week is being planned; `null` = closed. */
  split: Split | null
  /** The routines of that split, in order (the choices of each day). */
  routines: ReadonlyArray<{ id: ID; name: string }>
  onClose: () => void
}

/**
 * "Agenda da semana": one row per weekday (Monday first) with the phone's own picker
 * (a native <select>: big, familiar, works with a sweaty thumb). Nothing is saved until
 * "Salvar", and a tap outside does not throw the choices away.
 */
export function ScheduleSheet({ split, routines, onClose }: ScheduleSheetProps) {
  const { t } = useI18n()
  return (
    <Sheet
      open={split !== null}
      title={t.splits.schedule.title}
      onClose={onClose}
      dismissOnBackdrop={false}
    >
      {split && (
        <ScheduleForm key={split.id} split={split} routines={routines} onDone={onClose} />
      )}
    </Sheet>
  )
}

type ScheduleFormProps = {
  split: Split
  routines: ScheduleSheetProps['routines']
  onDone: () => void
}

function ScheduleForm({ split, routines, onDone }: ScheduleFormProps) {
  const { t } = useI18n()
  const run = useAction()
  const baseId = useId()
  const [plan, setPlan] = useState<WeekPlan>(
    () =>
      planOf(
        split.schedule,
        routines.map((routine) => routine.id),
      ) ?? Array.from({ length: DAYS_IN_WEEK }, () => null),
  )

  function choose(weekday: number, routineId: ID | null) {
    setPlan(plan.map((slot, index) => (index === weekday ? routineId : slot)))
  }

  async function handleSave() {
    if ((await run(() => setSplitSchedule(db, split.id, plan))) !== undefined) {
      onDone()
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t.splits.schedule.hint}</p>
      <ol className="flex flex-col gap-2">
        {t.splits.schedule.days.map((day, weekday) => (
          <li key={day} className="flex items-center gap-3">
            <label
              htmlFor={`${baseId}-${weekday}`}
              className="w-24 shrink-0 font-display text-lg font-semibold uppercase"
            >
              {day}
            </label>
            <select
              id={`${baseId}-${weekday}`}
              value={plan[weekday] ?? ''}
              onChange={(event) => choose(weekday, event.target.value || null)}
              className="min-h-12 min-w-0 flex-1 rounded-sm border-2 border-line-strong bg-background px-3 text-base text-text focus:border-text"
            >
              <option value="">{t.splits.schedule.rest}</option>
              {routines.map((routine) => (
                <option key={routine.id} value={routine.id}>
                  {routine.name}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ol>
      <Button variant="primary" fullWidth onClick={() => void handleSave()}>
        {t.common.save}
      </Button>
    </div>
  )
}
