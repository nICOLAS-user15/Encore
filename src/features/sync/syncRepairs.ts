import type { EncoreDB } from '../../db/db'
import { isActive, softDelete, updateRecord } from '../../db/repository'
import {
  LANGUAGES,
  type Exercise,
  type ID,
  type SetEntry,
  type Workout,
} from '../../db/types'
import { nameKey } from '../../lib/text'
import { finishWorkout } from '../workout/workoutActions'
import { listWorkoutSets } from '../workout/workoutQueries'
import { hasWorkoutBegun } from '../workout/workoutStats'

/*
 * Repairs after records from another device were merged in.
 *
 * Each record on its own is fine (the newest version won), but two devices that worked
 * apart can add up to a state the app never produces by itself: two workouts open, the
 * same exercise created twice, a set added to a workout the other device deleted.
 *
 * Two rules keep every device arriving at the SAME answer:
 * - a repair is decided only from the data (never "the local one wins"), so two devices
 *   holding the same records pick the same survivor;
 * - a repair is written through `repository.ts`, like any edit: it gets a new `updatedAt`
 *   and the `unsynced` mark, and reaches the other devices on the next sync.
 */

/** A deleted workout has no active sets (`deleteWorkout` deletes them together). */
export async function deleteSetsOfDeletedWorkouts(
  db: EncoreDB,
  touchedWorkouts: Workout[],
  touchedSets: SetEntry[],
): Promise<void> {
  // A workout that arrived deleted: sets added to it here, after that deletion's device
  // last saw it, are still active.
  for (const workout of touchedWorkouts) {
    if (workout.deletedAt !== null) {
      for (const set of await listWorkoutSets(db, workout.id)) {
        await softDelete(db.setEntries, set.id)
      }
    }
  }
  // A set that arrived active for a workout already deleted here.
  for (const set of touchedSets) {
    if (set.deletedAt === null) {
      const workout = await db.workouts.get(set.workoutId)
      if (workout && workout.deletedAt !== null) {
        await softDelete(db.setEntries, set.id)
      }
    }
  }
}

/**
 * Only one workout may be open. The one kept is the one being trained (begun), then the
 * most recently opened; the others are finished with the same rules as the "Finish
 * workout" button (`finishWorkout`: nothing completed → discarded).
 */
export async function closeExtraOpenWorkouts(db: EncoreDB): Promise<void> {
  const open = (await db.workouts.toArray()).filter(
    (workout) => isActive(workout) && workout.endedAt === null,
  )
  if (open.length < 2) {
    return
  }
  const ranked = await Promise.all(
    open.map(async (workout) => ({
      workout,
      begun: hasWorkoutBegun(workout, await listWorkoutSets(db, workout.id)),
    })),
  )
  ranked.sort(
    (a, b) =>
      Number(b.begun) - Number(a.begun) ||
      b.workout.startedAt - a.workout.startedAt ||
      a.workout.id.localeCompare(b.workout.id),
  )
  for (const { workout } of ranked.slice(1)) {
    await finishWorkout(db, workout.id)
  }
}

/** Library first, then the oldest, then the smallest id: the same order on every device. */
function bySeniority(a: Exercise, b: Exercise): number {
  return (
    Number(a.isCustom) - Number(b.isCustom) ||
    a.createdAt - b.createdAt ||
    a.id.localeCompare(b.id)
  )
}

/**
 * The same exercise created on two devices (same name, two ids) becomes one: the senior
 * copy stays, everything that pointed at the other is moved to it, and the other is
 * deleted. Without this, the history, "last time" and the records of one exercise would
 * be split in two.
 */
export async function mergeDuplicateExercises(db: EncoreDB): Promise<void> {
  const active = (await db.exercises.toArray()).filter(isActive).sort(bySeniority)
  const ownerOfName = new Map<string, ID>()
  const replacedBy = new Map<ID, ID>()
  for (const exercise of active) {
    const keys = LANGUAGES.map((language) => nameKey(exercise.names[language]))
    const owner = keys.map((key) => ownerOfName.get(key)).find((id) => id !== undefined)
    if (owner !== undefined) {
      replacedBy.set(exercise.id, owner)
      continue
    }
    for (const key of keys) {
      ownerOfName.set(key, exercise.id)
    }
  }
  if (replacedBy.size === 0) {
    return
  }
  const target = (id: ID) => replacedBy.get(id) ?? id

  for (const item of await db.routineExercises.toArray()) {
    if (replacedBy.has(item.exerciseId)) {
      await updateRecord(db.routineExercises, item.id, {
        exerciseId: target(item.exerciseId),
      })
    }
  }
  // A full read: pending sets (no `completedAt`) are outside the exercise index. It only
  // happens when a duplicate was found, which is rare.
  for (const set of await db.setEntries.toArray()) {
    if (replacedBy.has(set.exerciseId)) {
      await updateRecord(db.setEntries, set.id, { exerciseId: target(set.exerciseId) })
    }
  }
  for (const workout of await db.workouts.toArray()) {
    const ids = [
      ...Object.keys(workout.exerciseNotes ?? {}),
      ...Object.entries(workout.swaps ?? {}).flat(),
    ]
    if (!ids.some((id) => replacedBy.has(id))) {
      continue
    }
    const changes: Partial<Pick<Workout, 'exerciseNotes' | 'swaps'>> = {}
    if (workout.exerciseNotes) {
      const notes: Record<ID, string> = {}
      for (const [exerciseId, note] of Object.entries(workout.exerciseNotes)) {
        // Both copies had a note that day: the first one found is kept.
        notes[target(exerciseId)] ??= note
      }
      changes.exerciseNotes = notes
    }
    if (workout.swaps) {
      changes.swaps = Object.fromEntries(
        Object.entries(workout.swaps).map(([substitute, original]) => [
          target(substitute),
          target(original),
        ]),
      )
    }
    await updateRecord(db.workouts, workout.id, changes)
  }
  for (const id of replacedBy.keys()) {
    await softDelete(db.exercises, id)
  }
}
