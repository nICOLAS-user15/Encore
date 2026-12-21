import Dexie from 'dexie'
import type { EncoreDB } from '../../db/db'
import { canWarmUp, isAssisted, traitsOf } from '../../db/exerciseTraits'
import {
  createRecord,
  isActive,
  restoreRecord,
  softDelete,
  updateRecord,
  updateRecordWith,
} from '../../db/repository'
import type { ID, SetEntry, SetType, Timestamp, Workout } from '../../db/types'
import { clampLoadKg, clampReps } from '../../lib/limits'
import { listRoutineExercises } from '../routines/routineQueries'
import { getSettings, weightStepFor } from '../settings/settingsRepository'
import {
  getActiveWorkout,
  getLastPerformance,
  listWorkoutSets,
  type LastPerformance,
} from './workoutQueries'
import { cleanDrops } from './dropSets'
import { pendingPlannedSets, type PlannedValues } from './progression'
import {
  exerciseNoteOf,
  MAX_WORKOUT_MINUTES,
  finishTime,
  hasWorkoutBegun,
  isWorkingSet,
  warmupRamp,
  withDuration,
  withExerciseNote,
} from './workoutStats'

/*
 * Everything that WRITES during a workout. Each function saves right away: if the app
 * closes mid-workout, nothing is lost (a workout without `endedAt` stays active).
 */

type SetValues = Pick<SetEntry, 'weightKg' | 'reps'>

const EMPTY_VALUES: SetValues = { weightKg: 0, reps: 0 }

/**
 * Values for set number `index`: what was done in the same set
 * last time; if last time had fewer sets, repeats the last one;
 * with no history, uses the `fallback`.
 */
function pickValues(
  last: LastPerformance | null,
  index: number,
  fallback: SetValues,
): SetValues {
  // Extra (encore) sets from last time are not a template for the planned ones.
  const planned = last?.sets.filter((set) => set.type === 'normal') ?? []
  const source = planned[index] ?? planned.at(-1) ?? last?.sets.at(-1)
  return source ? { weightKg: source.weightKg, reps: source.reps } : fallback
}

/** Next free position in the workout (includes deleted sets, so it never repeats). */
async function nextPosition(db: EncoreDB, workoutId: ID): Promise<number> {
  const last = await db.setEntries
    .where('[workoutId+position]')
    .between([workoutId, Dexie.minKey], [workoutId, Dexie.maxKey])
    .last()
  return last ? last.position + 1 : 0
}

function createSet(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
  position: number,
  values: SetValues,
  type: SetType,
): Promise<SetEntry> {
  return createRecord(db.setEntries, {
    workoutId,
    exerciseId,
    position,
    weightKg: values.weightKg,
    reps: values.reps,
    type,
    completedAt: null,
  })
}

/**
 * Starts a workout (free with `routineId = null`, or from a routine).
 * If a workout is already in progress, returns it instead of creating another.
 * From a routine, it also creates the planned sets, pre-filled.
 */
export async function startWorkout(db: EncoreDB, routineId: ID | null): Promise<Workout> {
  return db.transaction(
    'rw',
    // exercises + settings: warm-up loads follow the equipment step and the bar.
    [
      db.workouts,
      db.setEntries,
      db.routineExercises,
      db.routines,
      db.exercises,
      db.settings,
    ],
    async () => {
      const active = await getActiveWorkout(db)
      if (active) {
        return active
      }
      // Stale screen (routine deleted in another tab): does not create an orphan workout.
      if (routineId !== null) {
        const routine = await db.routines.get(routineId)
        if (!routine || !isActive(routine)) {
          throw new Error(`Routine ${routineId} not found`)
        }
      }

      const workout = await createRecord(db.workouts, {
        routineId,
        startedAt: Date.now(),
        endedAt: null,
        // The timer starts on "Iniciar cronômetro" or with the first completed set.
        timerStartedAt: null,
        timerStoppedAt: null,
        timerPausedAt: null,
        notes: '',
      })

      if (routineId !== null) {
        const items = await listRoutineExercises(db, routineId)
        const settings = await getSettings(db)
        let position = 0
        for (const item of items) {
          // "Last time" in THIS routine (Upper A is not pre-filled with Upper B's numbers).
          const last = await getLastPerformance(
            db,
            item.exerciseId,
            workout.id,
            routineId,
          )
          const fallback: SetValues = {
            weightKg: item.referenceWeightKg ?? 0,
            reps: item.referenceReps ?? item.targetRepsMin,
          }
          // Warm-up ramp toward the first working load (none for bodyweight).
          const exercise = item.warmupSets
            ? await db.exercises.get(item.exerciseId)
            : undefined
          if (item.warmupSets && canWarmUp(traitsOf(exercise))) {
            const equipment = exercise?.equipment ?? 'barbell'
            const ramp = warmupRamp(
              pickValues(last, 0, fallback).weightKg,
              item.warmupSets,
              weightStepFor(settings, equipment),
              equipment === 'barbell' ? settings.barWeightKg : 0,
            )
            for (const values of ramp) {
              await createSet(db, workout.id, item.exerciseId, position, values, 'warmup')
              position++
            }
          }
          for (let index = 0; index < item.targetSets; index++) {
            const values = pickValues(last, index, fallback)
            await createSet(db, workout.id, item.exerciseId, position, values, 'normal')
            position++
          }
        }
      }

      return workout
    },
  )
}

export type StartResult =
  | { status: 'started'; workout: Workout }
  /** Another workout is in progress WITH completed sets: the screen asks what to do. */
  | { status: 'blocked'; active: Workout }

/**
 * A workout that was only opened (not begun) is reopened as it is only within this
 * window: afterwards it is a leftover from another day, and reusing it would date the
 * new workout (history, duration, weekly volume) by the old opening.
 */
export const REOPEN_WINDOW_MS = 2 * 60 * 60 * 1000

/**
 * Start from the list (Workout or Routines tab), allowing a change of mind:
 * - same workout already open: continues it;
 * - open workout that has not begun (`hasWorkoutBegun`: no timer, no completed set),
 *   for another routine or opened more than `REOPEN_WINDOW_MS` ago: it is discarded,
 *   since there is nothing to lose, and a fresh one starts;
 * - another workout that has begun: touches nothing and returns `blocked`.
 */
export async function startOrSwitchWorkout(
  db: EncoreDB,
  routineId: ID | null,
): Promise<StartResult> {
  // A single transaction: the "has it begun?" check and the discard cannot be separated.
  return db.transaction(
    'rw',
    // The same tables as startWorkout (warm-ups read exercises and settings).
    [
      db.workouts,
      db.setEntries,
      db.routineExercises,
      db.routines,
      db.exercises,
      db.settings,
    ],
    async (): Promise<StartResult> => {
      const active = await getActiveWorkout(db)
      if (active) {
        const sameRoutine = active.routineId === routineId
        const begun = hasWorkoutBegun(active, await listWorkoutSets(db, active.id))
        if (begun && !sameRoutine) {
          return { status: 'blocked', active }
        }
        const stale = Date.now() - active.startedAt > REOPEN_WINDOW_MS
        // Opened, then the routine was edited: the open workout still has the old sets.
        const outdated =
          sameRoutine &&
          routineId !== null &&
          (await routineEditedSince(db, routineId, active.startedAt))
        if (!begun && (!sameRoutine || stale || outdated)) {
          await deleteWorkout(db, active.id)
        }
      }
      return { status: 'started', workout: await startWorkout(db, routineId) }
    },
  )
}

/** Was the routine (or any of its exercises, removed ones included) changed after `since`? */
async function routineEditedSince(
  db: EncoreDB,
  routineId: ID,
  since: number,
): Promise<boolean> {
  const routine = await db.routines.get(routineId)
  if (routine && routine.updatedAt > since) {
    return true
  }
  const items = await db.routineExercises
    .where('[routineId+position]')
    .between([routineId, Dexie.minKey], [routineId, Dexie.maxKey])
    .toArray()
  return items.some((item) => item.updatedAt > since)
}

/** Adds an exercise to the workout (with one set, pre-filled from last time). */
export async function addExerciseToWorkout(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
): Promise<SetEntry> {
  // `workouts` too: "last time" looks at the routine of the workout.
  return db.transaction('rw', [db.workouts, db.setEntries], async () => {
    const workout = await db.workouts.get(workoutId)
    const last = await getLastPerformance(
      db,
      exerciseId,
      workoutId,
      workout?.routineId ?? null,
    )
    const position = await nextPosition(db, workoutId)
    return createSet(
      db,
      workoutId,
      exerciseId,
      position,
      pickValues(last, 0, EMPTY_VALUES),
      'normal',
    )
  })
}

/**
 * Adds one more set to an exercise, copying the load and reps of the
 * previous set. `type: 'encore'` marks the extra set, beyond the plan.
 */
export async function addSet(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
  type: Exclude<SetType, 'warmup'>,
): Promise<SetEntry> {
  return db.transaction('rw', db.setEntries, async () => {
    const sets = (await listWorkoutSets(db, workoutId)).filter(
      (set) => set.exerciseId === exerciseId,
    )
    const position = await nextPosition(db, workoutId)
    return createSet(db, workoutId, exerciseId, position, lastWorkingValues(sets), type)
  })
}

/**
 * "Adicionar aquecimento": creates the warm-up sets the screen showed (`planWarmup`), in
 * order, in one transaction. They are listed before the working sets even though they are
 * added later (`groupSetsByExercise`).
 */
export async function addWarmupSets(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
  steps: SetValues[],
): Promise<SetEntry[]> {
  return db.transaction('rw', db.setEntries, async () => {
    let position = await nextPosition(db, workoutId)
    const created: SetEntry[] = []
    for (const step of steps) {
      const values = { weightKg: clampLoadKg(step.weightKg), reps: clampReps(step.reps) }
      created.push(
        await createSet(db, workoutId, exerciseId, position++, values, 'warmup'),
      )
    }
    return created
  })
}

/** Load and reps of the last WORKING set (not the warm-up), or zeros if there is none. */
function lastWorkingValues(sets: SetEntry[]): SetValues {
  const previous = sets.filter(isWorkingSet).at(-1)
  return previous ? { weightKg: previous.weightKg, reps: previous.reps } : EMPTY_VALUES
}

/**
 * "+ Série" on a FINISHED workout (history): a set the user did but forgot to log.
 * It copies the last working set of the exercise and is born completed.
 *
 * `completedAt` is the workout's `endedAt`, not "now": "last time" and records order sets
 * by `completedAt`, so a set stamped "now" would make an old workout look like the most
 * recent one and change what the next workout is pre-filled with.
 */
export async function addSetToFinishedWorkout(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
): Promise<SetEntry> {
  return db.transaction('rw', [db.workouts, db.setEntries], async () => {
    const workout = await db.workouts.get(workoutId)
    if (!workout || !isActive(workout) || workout.endedAt === null) {
      throw new Error(`Workout ${workoutId} is not a finished workout`)
    }
    const sets = (await listWorkoutSets(db, workoutId)).filter(
      (set) => set.exerciseId === exerciseId,
    )
    const values = lastWorkingValues(sets)
    return createRecord(db.setEntries, {
      workoutId,
      exerciseId,
      position: await nextPosition(db, workoutId),
      weightKg: values.weightKg,
      reps: values.reps,
      type: 'normal',
      completedAt: workout.endedAt,
    })
  })
}

/**
 * "+ Adicionar exercício" on a FINISHED workout (history): an exercise the user did but
 * forgot to log. It gets one set, born completed at the workout's END (never "now": "last
 * time" and records order by `completedAt`), pre-filled with what was done in it BEFORE that
 * workout (0 × 0 with no history before it). The screen opens its editor right away, and
 * "+ Série" adds the others.
 */
export async function addExerciseToFinishedWorkout(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
): Promise<SetEntry> {
  // `workouts` too: "last time" looks at the routine's workouts.
  return db.transaction('rw', [db.workouts, db.setEntries], async () => {
    const workout = await db.workouts.get(workoutId)
    if (!workout || !isActive(workout) || workout.endedAt === null) {
      throw new Error(`Workout ${workoutId} is not a finished workout`)
    }
    const last = await getLastPerformance(
      db,
      exerciseId,
      workoutId,
      workout.routineId,
      workout.startedAt,
    )
    const values = pickValues(last, 0, EMPTY_VALUES)
    return createRecord(db.setEntries, {
      workoutId,
      exerciseId,
      position: await nextPosition(db, workoutId),
      weightKg: values.weightKg,
      reps: values.reps,
      type: 'normal',
      completedAt: workout.endedAt,
    })
  })
}

export type PastWorkout = {
  /** `null` = a free workout (no sets: they are added on its detail). */
  routineId: ID | null
  startedAt: Timestamp
  minutes: number
  /** The weekly goal in force now, kept for the streak (see `finishWorkout`). */
  weeklyGoal?: number
}

/**
 * "Registrar treino passado": a workout done without the app (phone left at home), born
 * FINISHED. It may be logged with another workout in progress (it is never the open one).
 * From a routine, its planned sets come completed at the workout's end, pre-filled with
 * what was done BEFORE that day (warm-ups are left out); the user then fixes the numbers on
 * its detail. Everything else follows from the dates: the week's goal counts it on its day,
 * records judge it against what came before, and the sequence only moves if it is the most
 * recent workout. The end can never be in the future.
 */
export async function logPastWorkout(db: EncoreDB, past: PastWorkout): Promise<Workout> {
  const minutes = Math.min(MAX_WORKOUT_MINUTES, Math.max(1, Math.round(past.minutes)))
  const startedAt = past.startedAt
  const endedAt = startedAt + minutes * 60_000
  if (!Number.isFinite(startedAt) || startedAt < 0 || endedAt > Date.now()) {
    throw new Error('A past workout must end before now')
  }
  return db.transaction(
    'rw',
    [db.workouts, db.setEntries, db.routineExercises, db.routines],
    async () => {
      const { routineId } = past
      if (routineId !== null) {
        const routine = await db.routines.get(routineId)
        if (!routine || !isActive(routine)) {
          throw new Error(`Routine ${routineId} not found`)
        }
      }
      const workout = await createRecord(db.workouts, {
        routineId,
        startedAt,
        endedAt,
        timerStartedAt: null,
        timerStoppedAt: null,
        timerPausedAt: null,
        notes: '',
        ...(past.weeklyGoal === undefined ? {} : { weeklyGoal: past.weeklyGoal }),
      })
      if (routineId !== null) {
        let position = 0
        for (const item of await listRoutineExercises(db, routineId)) {
          const last = await getLastPerformance(
            db,
            item.exerciseId,
            workout.id,
            routineId,
            startedAt,
          )
          const fallback: SetValues = {
            weightKg: item.referenceWeightKg ?? 0,
            reps: item.referenceReps ?? item.targetRepsMin,
          }
          for (let index = 0; index < item.targetSets; index++) {
            const values = pickValues(last, index, fallback)
            await createRecord(db.setEntries, {
              workoutId: workout.id,
              exerciseId: item.exerciseId,
              position,
              weightKg: values.weightKg,
              reps: values.reps,
              type: 'normal',
              completedAt: endedAt,
            })
            position++
          }
        }
      }
      return workout
    },
  )
}

export async function updateSet(
  db: EncoreDB,
  setId: ID,
  changes: Partial<Pick<SetEntry, 'weightKg' | 'reps' | 'rir' | 'drops'>>,
): Promise<void> {
  // Whatever the screen sent, only values a backup accepts are written (see limits.ts).
  await updateRecord(db.setEntries, setId, {
    ...changes,
    ...(changes.weightKg !== undefined && { weightKg: clampLoadKg(changes.weightKg) }),
    ...(changes.reps !== undefined && { reps: clampReps(changes.reps) }),
    ...('drops' in changes && { drops: cleanDrops(changes.drops) }),
  })
}

/** Logs (or clears, with `null`) the reps in reserve of a set: one tap on the rest bar. */
export async function setSetRir(
  db: EncoreDB,
  setId: ID,
  rir: number | null,
): Promise<void> {
  await updateRecord(db.setEntries, setId, { rir })
}

/**
 * "Aplicar" button of the load suggestion: writes each pending planned set's own values
 * (`planSuggestion` decides them set by set). A set completed meanwhile, a warm-up or an
 * encore is never touched. Returns how many sets changed.
 */
export async function applyPlannedValues(
  db: EncoreDB,
  plan: PlannedValues[],
): Promise<number> {
  return db.transaction('rw', db.setEntries, async () => {
    let changed = 0
    for (const values of plan) {
      const set = await db.setEntries.get(values.id)
      if (!set || !isActive(set) || set.type !== 'normal' || set.completedAt !== null) {
        continue
      }
      if (set.weightKg !== values.weightKg || set.reps !== values.reps) {
        await updateRecord(db.setEntries, set.id, {
          weightKg: values.weightKg,
          reps: values.reps,
        })
        changed++
      }
    }
    return changed
  })
}

/**
 * After changing the load of a set, the planned sets still pending that had
 * the SAME old load follow the new one (60 → 65 kg on the 1st moves the others to 65).
 * Sets the user already adjusted by hand (different load) are not touched.
 * Returns how many sets changed.
 */
export async function followWeightChange(
  db: EncoreDB,
  set: Pick<SetEntry, 'id' | 'workoutId' | 'exerciseId' | 'type'>,
  fromKg: number,
  toKg: number,
): Promise<number> {
  if (set.type !== 'normal' || fromKg === toKg) {
    return 0
  }
  return db.transaction('rw', db.setEntries, async () => {
    const sets = await listWorkoutSets(db, set.workoutId)
    const followers = pendingPlannedSets(
      sets.filter((other) => other.exerciseId === set.exerciseId),
    ).filter((other) => other.id !== set.id && other.weightKg === fromKg)
    for (const follower of followers) {
      await updateRecord(db.setEntries, follower.id, { weightKg: toKg })
    }
    return followers.length
  })
}

/** Marks/unmarks the set as completed. Returns `true` if it ended up completed. */
export async function toggleSetCompleted(db: EncoreDB, setId: ID): Promise<boolean> {
  // Read and write in the same transaction: a double tap does not complete twice.
  let completed = false
  await updateRecordWith(db.setEntries, setId, (set) => {
    completed = set.completedAt === null
    return { completedAt: completed ? Date.now() : null }
  })
  return completed
}

/**
 * Puts the set in the state the user MEANT (`completed`), instead of flipping it. A double
 * tap on ✓ or on "Concluir série" sends the same intention twice: the second one changes
 * nothing. Returns `true` only if the set really changed.
 *
 * Completing a set also starts the workout timer if the user never tapped "Iniciar":
 * otherwise a forgotten tap would leave the duration as "from opening to finishing".
 * Un-completing never stops it.
 */
export async function setSetCompleted(
  db: EncoreDB,
  setId: ID,
  completed: boolean,
): Promise<boolean> {
  return db.transaction('rw', [db.setEntries, db.workouts], async () => {
    const set = await db.setEntries.get(setId)
    if (!set || !isActive(set) || (set.completedAt !== null) === completed) {
      return false
    }
    const now = Date.now()
    await updateRecord(db.setEntries, setId, { completedAt: completed ? now : null })
    if (completed) {
      const workout = await db.workouts.get(set.workoutId)
      if (workout && workout.endedAt === null && workout.timerStartedAt === null) {
        await updateRecord(db.workouts, workout.id, { timerStartedAt: now })
      }
    }
    return true
  })
}

/** Deletes a set (soft). Returns its id, for "Desfazer" (`restoreSets`). */
export async function deleteSet(db: EncoreDB, setId: ID): Promise<ID> {
  await softDelete(db.setEntries, setId)
  return setId
}

/**
 * Removes an exercise from the workout (soft-deletes all its sets in this workout).
 * Returns the deleted ids, for "Desfazer" (`restoreSets`).
 */
export async function removeExerciseFromWorkout(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
): Promise<ID[]> {
  return db.transaction('rw', db.setEntries, async () => {
    const sets = (await listWorkoutSets(db, workoutId)).filter(
      (set) => set.exerciseId === exerciseId,
    )
    for (const set of sets) {
      await softDelete(db.setEntries, set.id)
    }
    return sets.map((set) => set.id)
  })
}

/**
 * "Trocar exercício" (the machine is taken): the PENDING sets of `fromId` move to
 * `toId`, in place (same positions), pre-filled with the substitute's own last time
 * (same routine first); with no history, the load starts at 0 and the reps stay. Sets
 * already done stay with the original exercise. The workout remembers the swap, so the
 * substitute keeps the routine target of the exercise it replaces (`targetFor`).
 * Returns how many sets moved.
 */
export async function swapExercise(
  db: EncoreDB,
  workoutId: ID,
  fromId: ID,
  toId: ID,
): Promise<number> {
  return db.transaction('rw', [db.workouts, db.setEntries, db.exercises], async () => {
    const workout = await db.workouts.get(workoutId)
    if (!workout || fromId === toId) {
      return 0
    }
    const pending = (await listWorkoutSets(db, workoutId)).filter(
      (set) => set.exerciseId === fromId && set.completedAt === null,
    )
    if (pending.length === 0) {
      return 0
    }
    const last = await getLastPerformance(db, toId, workoutId, workout.routineId)
    // Crunches swapped for a plank: "12" reps must not become 12 seconds (with no history of
    // the substitute the sets start at 0, and the first ✓ opens the editor). The same for a
    // load that becomes help, or the other way around. A warm-up that would lose its
    // meaning goes away.
    const [from, to] = (await db.exercises.bulkGet([fromId, toId])).map(traitsOf)
    const sameMeasure = from.measure === to.measure
    const sameLoad = sameMeasure && isAssisted(from) === isAssisted(to)
    let planned = 0
    for (const set of pending) {
      if (set.type === 'warmup' && !(sameLoad && canWarmUp(to))) {
        await softDelete(db.setEntries, set.id)
        continue
      }
      const kept = sameMeasure ? set.reps : 0
      const values =
        set.type === 'normal'
          ? pickValues(last, planned++, { weightKg: 0, reps: kept })
          : { weightKg: sameLoad ? set.weightKg : 0, reps: kept }
      // A drop set belongs to the exercise it was done on: the substitute starts clean.
      await updateRecord(db.setEntries, set.id, {
        exerciseId: toId,
        ...values,
        drops: undefined,
      })
    }
    const swaps = workout.swaps ?? {}
    // Swapping a substitute again still points at the routine's original exercise.
    const original = Object.hasOwn(swaps, fromId) ? swaps[fromId] : fromId
    await updateRecord(db.workouts, workoutId, { swaps: { ...swaps, [toId]: original } })
    return pending.length
  })
}

/** What `correctExercise` changed, for "Desfazer" (`undoCorrection`). */
export type ExerciseCorrection = {
  workoutId: ID
  fromId: ID
  toId: ID
  /** The sets that moved, with the reps in reserve they had. */
  sets: Array<Pick<SetEntry, 'id' | 'rir'>>
  /** The day's notes of the two exercises, as they were ('' = none). */
  fromNote: string
  toNote: string
  swaps: Record<ID, ID>
}

/**
 * The sets were logged on the WRONG exercise (barbell curl instead of EZ-bar curl): all of
 * them move to `toId`, done ones included, with the day's note. Unlike `swapExercise`,
 * nothing is pre-filled: load, reps and time of each set are what the user really did, only
 * the exercise was wrong. If `toId` is already in the workout, the two become one.
 * Records, volume, charts and "last time" are derived from the sets and follow on their own.
 */
export async function correctExercise(
  db: EncoreDB,
  workoutId: ID,
  fromId: ID,
  toId: ID,
): Promise<ExerciseCorrection | null> {
  return db.transaction('rw', [db.workouts, db.setEntries, db.exercises], async () => {
    const workout = await db.workouts.get(workoutId)
    const sets = (await listWorkoutSets(db, workoutId)).filter(
      (set) => set.exerciseId === fromId,
    )
    if (!workout || !isActive(workout) || fromId === toId || sets.length === 0) {
      return null
    }
    // A timed exercise has no reps in reserve.
    const timed = traitsOf(await db.exercises.get(toId)).measure === 'time'
    for (const set of sets) {
      await updateRecord(db.setEntries, set.id, {
        exerciseId: toId,
        ...(timed && { rir: null }),
      })
    }

    const swaps = workout.swaps ?? {}
    const fromNote = exerciseNoteOf(workout, fromId)
    const toNote = exerciseNoteOf(workout, toId)
    // The routine's target follows, as in a swap; nothing is left of the wrong exercise.
    const original = Object.hasOwn(swaps, fromId) ? swaps[fromId] : fromId
    const others = Object.entries(swaps).filter(([id]) => id !== fromId && id !== toId)
    const notes = withExerciseNote(workout.exerciseNotes, fromId, '')
    await updateRecord(db.workouts, workoutId, {
      swaps: Object.fromEntries(
        original === toId ? others : [...others, [toId, original]],
      ),
      exerciseNotes: withExerciseNote(
        notes,
        toId,
        [toNote, fromNote].filter(Boolean).join('\n'),
      ),
    })
    return {
      workoutId,
      fromId,
      toId,
      sets: sets.map(({ id, rir }) => ({ id, rir: rir ?? null })),
      fromNote,
      toNote,
      swaps,
    }
  })
}

/** Undoes `correctExercise`: exactly the sets it moved go back, with both notes. */
export async function undoCorrection(
  db: EncoreDB,
  correction: ExerciseCorrection,
): Promise<void> {
  const { workoutId, fromId, toId, fromNote, toNote, swaps } = correction
  await db.transaction('rw', [db.workouts, db.setEntries], async () => {
    for (const { id, rir } of correction.sets) {
      await updateRecord(db.setEntries, id, { exerciseId: fromId, rir })
    }
    await updateRecordWith(db.workouts, workoutId, (workout) => ({
      swaps,
      exerciseNotes: withExerciseNote(
        withExerciseNote(workout.exerciseNotes, toId, toNote),
        fromId,
        fromNote,
      ),
    }))
  })
}

/**
 * Undoes the deletion of sets ("Desfazer" button). A set only comes back where it still
 * makes sense: never into a workout that was discarded or deleted meanwhile (it would
 * become an invisible "last time" and count for records), and a PENDING set never comes
 * back into a workout that was finished meanwhile (finishing discards pending sets).
 */
export async function restoreSets(db: EncoreDB, setIds: ID[]): Promise<void> {
  await db.transaction('rw', [db.setEntries, db.workouts], async () => {
    for (const id of setIds) {
      const set = await db.setEntries.get(id)
      const workout = set ? await db.workouts.get(set.workoutId) : undefined
      if (!set || !workout || !isActive(workout)) {
        continue
      }
      if (workout.endedAt !== null && set.completedAt === null) {
        continue
      }
      await restoreRecord(db.setEntries, id)
    }
  })
}

/**
 * Saves the day's note of an exercise in this workout (empty text removes it). Read and
 * write happen in one transaction, so saving one exercise's note never drops another's.
 */
export async function setExerciseNote(
  db: EncoreDB,
  workoutId: ID,
  exerciseId: ID,
  text: string,
): Promise<void> {
  await updateRecordWith(db.workouts, workoutId, (workout) => ({
    exerciseNotes: withExerciseNote(workout.exerciseNotes, exerciseId, text),
  }))
}

/** Turns on the workout timer (works only once: after starting, it does not restart). */
export async function startWorkoutTimer(db: EncoreDB, workoutId: ID): Promise<void> {
  // Read and write in one transaction (like every other write): a tap racing with
  // "Finalizar" cannot write over a state it did not see.
  await db.transaction('rw', db.workouts, async () => {
    const workout = await db.workouts.get(workoutId)
    if (workout && workout.timerStartedAt === null) {
      await updateRecord(db.workouts, workoutId, { timerStartedAt: Date.now() })
    }
  })
}

/** Pauses the timer (if running): the clock freezes until resumed. */
export async function pauseWorkoutTimer(db: EncoreDB, workoutId: ID): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const workout = await db.workouts.get(workoutId)
    if (
      workout &&
      workout.timerStartedAt !== null &&
      workout.timerStoppedAt === null &&
      !workout.timerPausedAt
    ) {
      await updateRecord(db.workouts, workoutId, { timerPausedAt: Date.now() })
    }
  })
}

/**
 * Resumes the paused timer. Advances `timerStartedAt` by the pause length, so
 * it does not count toward the duration (and the clock continues from where it stopped).
 */
export async function resumeWorkoutTimer(db: EncoreDB, workoutId: ID): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const workout = await db.workouts.get(workoutId)
    // Only a paused timer that was not stopped meanwhile (finishing also stops it).
    if (
      workout &&
      workout.timerStartedAt !== null &&
      workout.timerStoppedAt === null &&
      workout.timerPausedAt
    ) {
      await updateRecord(db.workouts, workoutId, {
        timerStartedAt: workout.timerStartedAt + (Date.now() - workout.timerPausedAt),
        timerPausedAt: null,
      })
    }
  })
}

/**
 * Soft-deletes the workout and all its sets (discard or delete from the history).
 * Returns the ids of the deleted sets, for "Desfazer" (`restoreWorkout`).
 */
export async function deleteWorkout(db: EncoreDB, workoutId: ID): Promise<ID[]> {
  return db.transaction('rw', [db.workouts, db.setEntries], async () => {
    const sets = await listWorkoutSets(db, workoutId)
    for (const set of sets) {
      await softDelete(db.setEntries, set.id)
    }
    await softDelete(db.workouts, workoutId)
    return sets.map((set) => set.id)
  })
}

/** Undoes `deleteWorkout`: the workout and the sets it deleted come back. */
export async function restoreWorkout(
  db: EncoreDB,
  workoutId: ID,
  setIds: ID[],
): Promise<void> {
  await db.transaction('rw', [db.workouts, db.setEntries], async () => {
    await restoreRecord(db.workouts, workoutId)
    for (const id of setIds) {
      await restoreRecord(db.setEntries, id)
    }
  })
}

/**
 * Finishes the workout: discards the uncompleted sets and writes `endedAt`.
 * With no completed set there is nothing to save: the workout is discarded.
 * A workout forgotten open ends at its last completed set, not now (`finishTime`).
 */
export async function finishWorkout(
  db: EncoreDB,
  workoutId: ID,
  /** The weekly goal in force now, kept on the workout for the streak (absent: none kept). */
  weeklyGoal?: number,
): Promise<'finished' | 'discarded'> {
  return db.transaction('rw', [db.workouts, db.setEntries], async () => {
    // Second tap on "Finalizar" (or another tab): already finished, does not touch `endedAt`.
    const existing = await db.workouts.get(workoutId)
    if (existing?.endedAt != null) {
      return 'finished'
    }
    const sets = await listWorkoutSets(db, workoutId)
    const completed = sets.filter((set) => set.completedAt !== null)
    if (completed.length === 0) {
      await deleteWorkout(db, workoutId)
      return 'discarded'
    }

    for (const set of sets) {
      if (set.completedAt === null) {
        await softDelete(db.setEntries, set.id)
      }
    }
    // Finishing also stops the timer, if it is still running or paused
    // (paused: the time stops at the moment of the pause, not at the finish).
    const workout = await db.workouts.get(workoutId)
    const timerRunning =
      workout !== undefined &&
      workout.timerStartedAt !== null &&
      workout.timerStoppedAt === null
    const endedAt = finishTime(
      existing?.startedAt ?? Date.now(),
      completed.flatMap((set) => (set.completedAt === null ? [] : [set.completedAt])),
      Date.now(),
    )
    const goal = weeklyGoal === undefined ? {} : { weeklyGoal }
    await updateRecord(
      db.workouts,
      workoutId,
      timerRunning
        ? {
            ...goal,
            endedAt,
            // Paused before the end: the pause stands. (A pause after a forgotten
            // workout's last set does not stretch it either.)
            timerStoppedAt: Math.min(workout.timerPausedAt ?? endedAt, endedAt),
            timerPausedAt: null,
          }
        : { ...goal, endedAt },
    )
    return 'finished'
  })
}

/**
 * Corrects how long a FINISHED workout lasted (history detail), for one that was left
 * open or whose timer was forgotten. An open workout is not touched: its timer is live.
 */
export async function setWorkoutDuration(
  db: EncoreDB,
  workoutId: ID,
  minutes: number,
): Promise<void> {
  await updateRecordWith(db.workouts, workoutId, (workout) =>
    workout.endedAt === null ? {} : withDuration(workout, minutes),
  )
}
