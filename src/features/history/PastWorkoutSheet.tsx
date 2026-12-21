import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { db } from '../../db/db'
import type { ID } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { localDay } from '../../lib/calendar'
import { useNow } from '../../lib/useNow'
import { Button } from '../../ui/Button'
import { ChoiceButton } from '../../ui/ChoiceButton'
import { NumberStepper } from '../../ui/NumberStepper'
import { Sheet } from '../../ui/Sheet'
import { TextField } from '../../ui/TextField'
import { useAction } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import { logPastWorkout } from '../workout/workoutActions'
import { useWeeklyGoal } from '../workout/useWeeklyGoal'
import { MAX_WORKOUT_MINUTES } from '../workout/workoutStats'

/** Where a new past workout starts: yesterday at 18:00, one hour long. */
const DEFAULT_START = '18:00'
const DEFAULT_MINUTES = 60

type PastWorkoutSheetProps = {
  open: boolean
  onClose: () => void
}

/**
 * "Registrar treino passado" (History): day, start, duration and the routine (or a free
 * workout). Saving creates the workout already finished (`logPastWorkout`) and opens its
 * detail, where the numbers are fixed and exercises added.
 */
export function PastWorkoutSheet({ open, onClose }: PastWorkoutSheetProps) {
  const { t } = useI18n()
  return (
    // A tap outside must not throw the typed values away (same as the set editor).
    <Sheet
      open={open}
      title={t.history.past.title}
      onClose={onClose}
      dismissOnBackdrop={false}
    >
      {/* Sheet only renders its content while open: the form starts fresh each time. */}
      <PastWorkoutForm onClose={onClose} />
    </Sheet>
  )
}

/** Local "YYYY-MM-DD" + "HH:MM" → epoch ms (`NaN` when either is empty or invalid). */
function toTimestamp(day: string, time: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time)) {
    return Number.NaN
  }
  // Without a "Z" the date is read in local time, which is what the user typed.
  return new Date(`${day}T${time}`).getTime()
}

function PastWorkoutForm({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const run = useAction()
  const once = useSingleFlight()
  const now = useNow(60_000)
  const routines = useLiveQuery(() => listRoutinesWithExercises(db), [])
  // Today's goal is kept on it, like on any finished workout.
  const weeklyGoal = useWeeklyGoal()

  const [day, setDay] = useState(() => {
    const yesterday = new Date(now)
    yesterday.setDate(yesterday.getDate() - 1)
    return localDay(yesterday)
  })
  const [start, setStart] = useState(DEFAULT_START)
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES)
  const [routineId, setRoutineId] = useState<ID | null>(null)

  const startedAt = toTimestamp(day, start)
  const valid = Number.isFinite(startedAt)
  const inFuture = valid && startedAt + minutes * 60_000 > now

  async function save() {
    const workout = await once(() =>
      run(() => logPastWorkout(db, { routineId, startedAt, minutes, weeklyGoal })),
    )
    if (workout) {
      onClose()
      void navigate(`/historico/${workout.id}`)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted">{t.history.past.hint}</p>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          type="date"
          label={t.history.past.day}
          value={day}
          max={localDay(new Date(now))}
          onChange={setDay}
        />
        <TextField
          type="time"
          label={t.history.past.start}
          value={start}
          onChange={setStart}
        />
      </div>
      <NumberStepper
        label={t.history.duration}
        unit={t.history.durationUnit}
        step={5}
        min={1}
        max={MAX_WORKOUT_MINUTES}
        value={minutes}
        onChange={setMinutes}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-medium text-muted">
          {t.history.past.routine}
        </legend>
        <div className="flex flex-wrap gap-2">
          <ChoiceButton selected={routineId === null} onClick={() => setRoutineId(null)}>
            {t.workout.freeWorkout}
          </ChoiceButton>
          {routines?.map(({ routine }) => (
            <ChoiceButton
              key={routine.id}
              selected={routineId === routine.id}
              onClick={() => setRoutineId(routine.id)}
            >
              {routine.name}
            </ChoiceButton>
          ))}
        </div>
      </fieldset>
      {inFuture && (
        <p role="alert" className="text-sm text-text">
          {t.history.past.future}
        </p>
      )}
      <Button
        variant="primary"
        fullWidth
        disabled={!valid || inFuture}
        onClick={() => void save()}
      >
        {t.history.past.save}
      </Button>
    </div>
  )
}
