import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../../db/db'
import { listActiveExercises } from '../../db/queries'
import type { Exercise, ID, MuscleGroup } from '../../db/types'
import { useI18n } from '../../i18n/context'
import { Sheet } from '../../ui/Sheet'
import { useAction } from '../../ui/toastContext'
import { useSingleFlight } from '../../ui/useSingleFlight'
import { createCustomExercise, type NewExerciseInput } from './exerciseActions'
import { ExerciseBrowser } from './ExerciseBrowser'
import { NewExerciseForm } from './NewExerciseForm'

type ExercisePickerProps = {
  open: boolean
  onClose: () => void
  onPick: (exercise: Exercise) => void
  /** Title of the list (default "Adicionar exercício"). */
  title?: string
  /** Starts filtered on this muscle group. */
  initialGroup?: MuscleGroup
  /** Exercises left out of the list (e.g. the ones already in the workout, on a swap). */
  excludeIds?: ID[]
}

/**
 * Sheet to pick an exercise (active workout and routine editor).
 * If the exercise is not in the library, it can be created right there: it is saved
 * to the library and comes already selected.
 */
export function ExercisePicker({
  open,
  onClose,
  onPick,
  title,
  initialGroup,
  excludeIds,
}: ExercisePickerProps) {
  const { t, language } = useI18n()
  const exercises = useLiveQuery(() => listActiveExercises(db, language), [language])
  // `null` = viewing the list; text = creating a new exercise with this initial name.
  const [creatingName, setCreatingName] = useState<string | null>(null)
  const run = useAction()
  const once = useSingleFlight()

  function close() {
    setCreatingName(null) // the next opening starts on the list
    onClose()
  }

  async function handleCreate(input: NewExerciseInput) {
    // A double tap on "Criar e adicionar" must not add the exercise twice.
    const exercise = await once(() => run(() => createCustomExercise(db, input)))
    if (exercise !== undefined) {
      setCreatingName(null)
      onPick(exercise)
    }
  }

  return (
    <Sheet
      open={open}
      title={
        creatingName === null ? (title ?? t.exercises.pickTitle) : t.exercises.newTitle
      }
      onClose={close}
    >
      {exercises &&
        (creatingName === null ? (
          <ExerciseBrowser
            exercises={
              excludeIds
                ? exercises.filter((exercise) => !excludeIds.includes(exercise.id))
                : exercises
            }
            onSelect={onPick}
            onCreate={setCreatingName}
            initialGroup={initialGroup}
          />
        ) : (
          <NewExerciseForm
            initialName={creatingName}
            onCreate={(input) => void handleCreate(input)}
            onCancel={() => setCreatingName(null)}
          />
        ))}
    </Sheet>
  )
}
