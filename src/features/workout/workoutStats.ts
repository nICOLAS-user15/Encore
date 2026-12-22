import type { ID, SetEntry, Workout } from '../../db/types'

/*
 * Pure functions (no database, no React) over the sets of a workout.
 * Pure = easy to test: same input, same output.
 */

export type ExerciseGroup = {
  exerciseId: ID
  sets: SetEntry[]
}

/**
 * Groups the sets by exercise. The order of the exercises is the order in which
 * each one first appears in the workout. Within each exercise, the
 * warm-ups come first (even if added later), and the rest keeps its order.
 */
export function groupSetsByExercise(sets: SetEntry[]): ExerciseGroup[] {
  const ordered = [...sets].sort((a, b) => a.position - b.position)
  const groups: ExerciseGroup[] = []
  const groupById = new Map<ID, ExerciseGroup>()

  for (const set of ordered) {
    let group = groupById.get(set.exerciseId)
    if (!group) {
      group = { exerciseId: set.exerciseId, sets: [] }
      groupById.set(set.exerciseId, group)
      groups.push(group)
    }
    group.sets.push(set)
  }

  for (const group of groups) {
    // sort is stable: among sets of the same type, the position order is kept.
    group.sets.sort((a, b) => Number(isWorkingSet(a)) - Number(isWorkingSet(b)))
  }
  return groups
}

/**
 * The sets in the order they are done. `blocks` = the workout's exercises as they are done
 * (`workoutBlocks`): one exercise alone keeps its sets as they are; a superset (two or more
 * exercises) does every warm-up first, exercise by exercise, then the working sets in
 * rounds: the 1st of each exercise, then the 2nd... An exercise with more sets than the
 * others finishes alone at the end.
 */
export function setsInDoingOrder(blocks: ExerciseGroup[][]): SetEntry[] {
  return blocks.flatMap((block) => {
    if (block.length === 1) {
      return block[0].sets
    }
    const ordered = block.flatMap((group) =>
      group.sets.filter((set) => !isWorkingSet(set)),
    )
    const working = block.map((group) => group.sets.filter(isWorkingSet))
    const rounds = Math.max(0, ...working.map((list) => list.length))
    for (let round = 0; round < rounds; round++) {
      for (const list of working) {
        if (round < list.length) {
          ordered.push(list[round])
        }
      }
    }
    return ordered
  })
}

/** Every exercise alone: the blocks of a workout without supersets. */
export function aloneBlocks(groups: ExerciseGroup[]): ExerciseGroup[][] {
  return groups.map((group) => [group])
}

/**
 * The next set to do ("where I am"): the first pending one AFTER the last
 * completed set (by timestamp), in doing order (`setsInDoingOrder`). This way the
 * highlight follows the user even if they skip an exercise (busy machine); the skipped
 * one comes back at the end, wrapping around the list. With nothing completed, it is the
 * first pending one. All done: `null`.
 */
export function nextPendingSetId(ordered: SetEntry[]): ID | null {
  // Position of the last completed set (-1 = none yet).
  let lastIndex = -1
  let lastTime = Number.NEGATIVE_INFINITY
  ordered.forEach((set, index) => {
    if (set.completedAt !== null && set.completedAt > lastTime) {
      lastTime = set.completedAt
      lastIndex = index
    }
  })

  // Moves forward from it; the `%` (remainder) wraps back to the start of the list.
  for (let step = 1; step <= ordered.length; step++) {
    const set = ordered[(lastIndex + step) % ordered.length]
    if (!isCompleted(set)) {
      return set.id
    }
  }
  return null
}

export function isCompleted(set: SetEntry): boolean {
  return set.completedAt !== null
}

/**
 * Whether the user has really begun the workout: the timer was started or a set was
 * completed. Before that the workout is only OPEN (the user tapped a routine to look at
 * it): it is not "in progress" for the banner, the "Continuar" card or opening the app.
 */
export function hasWorkoutBegun(
  workout: Pick<Workout, 'timerStartedAt'>,
  sets: Array<Pick<SetEntry, 'completedAt'>>,
): boolean {
  return workout.timerStartedAt !== null || sets.some((set) => set.completedAt !== null)
}

/** "Working" set = everything that is not a warm-up. Only these count in the numbers. */
export function isWorkingSet(set: Pick<SetEntry, 'type'>): boolean {
  return set.type !== 'warmup'
}

/**
 * Number of each set within the exercise: 1, 2, 3... only for working sets;
 * warm-up gets `null` (the screen shows "Aquec.").
 */
export function numberSets(sets: SetEntry[]): Array<number | null> {
  let count = 0
  return sets.map((set) => (isWorkingSet(set) ? ++count : null))
}

/**
 * Next routine in the sequence: the one after the last trained
 * (wrapping to the start at the end of the list). With no history, suggests the first.
 */
export function suggestNextRoutineId(
  routineIds: ID[],
  lastRoutineId: ID | null,
): ID | null {
  if (routineIds.length === 0) {
    return null
  }
  // indexOf returns -1 if not found: -1 + 1 = 0, i.e. the first.
  const lastIndex = lastRoutineId === null ? -1 : routineIds.indexOf(lastRoutineId)
  return routineIds[(lastIndex + 1) % routineIds.length]
}

type WorkoutTimes = Pick<
  Workout,
  'startedAt' | 'endedAt' | 'timerStartedAt' | 'timerStoppedAt' | 'timerPausedAt'
>

/**
 * Time shown on the timer (0 if not started). Stopped or paused, the clock
 * freezes at the moment of "Parar"/"Pausar".
 */
export function timerElapsedMs(
  workout: Pick<Workout, 'timerStartedAt' | 'timerStoppedAt' | 'timerPausedAt'>,
  now: number,
): number {
  if (workout.timerStartedAt === null) {
    return 0
  }
  const end = workout.timerStoppedAt ?? workout.timerPausedAt ?? now
  return end - workout.timerStartedAt
}

/**
 * Workout duration for the history.
 * - With the timer: from "Iniciar" to "Parar" (or until finishing, if it was not stopped).
 * - Without the timer (the user never started it): from opening to finishing,
 *   as an estimate, to avoid showing "0 min".
 */
export function workoutDurationMs(workout: WorkoutTimes, now = Date.now()): number {
  if (workout.timerStartedAt !== null) {
    const end = workout.timerStoppedAt ?? workout.timerPausedAt ?? workout.endedAt ?? now
    return end - workout.timerStartedAt
  }
  return (workout.endedAt ?? now) - workout.startedAt
}

/**
 * A workout whose last completed set is older than this was forgotten open, not still
 * going: an hour covers a long rest, a chat or some cardio after the last set.
 */
export const STALE_FINISH_MS = 60 * 60 * 1000

/**
 * When a workout being finished at `now` really ended. Normally `now`; but a workout left
 * open (finished the next morning) ends at its last completed set, or it would go into the
 * history, the comparison and the review as an 18-hour session.
 */
export function finishTime(
  startedAt: number,
  completedAt: number[],
  now: number,
): number {
  const lastSet = Math.max(startedAt, ...completedAt)
  return now - lastSet > STALE_FINISH_MS ? lastSet : now
}

/** Longest duration a finished workout can be corrected to (minutes). */
export const MAX_WORKOUT_MINUTES = 24 * 60

/**
 * The fields that make a finished workout last `minutes` (see `workoutDurationMs`): with
 * the timer, it stops that long after it started; without it, the workout ends that long
 * after it was opened. The start never moves: it is the workout's place in the history.
 */
export function withDuration(
  workout: WorkoutTimes,
  minutes: number,
): Partial<WorkoutTimes> {
  const whole = Math.round(Number.isFinite(minutes) ? minutes : 1)
  const ms = Math.min(MAX_WORKOUT_MINUTES, Math.max(1, whole)) * 60_000
  return workout.timerStartedAt !== null
    ? { timerStoppedAt: workout.timerStartedAt + ms, timerPausedAt: null }
    : { endedAt: workout.startedAt + ms }
}

/** Completed working sets (what counts as "done" in the history). */
export function completedWorkingSets(sets: SetEntry[]): SetEntry[] {
  return sets.filter((set) => isCompleted(set) && isWorkingSet(set))
}

/**
 * What was done in the SAME set last time, for each set of today: the Nth normal set
 * pairs with last time's Nth normal set, the Nth encore with the Nth encore. Warm-up
 * pairs with nothing (it is not a target to beat). Sets with no counterpart are left out.
 */
export function previousSetsById<T extends Pick<SetEntry, 'id' | 'type'>>(
  sets: T[],
  lastSets: SetEntry[],
): Map<ID, SetEntry> {
  const result = new Map<ID, SetEntry>()
  for (const type of ['normal', 'encore'] as const) {
    const previous = lastSets.filter((set) => set.type === type)
    sets
      .filter((set) => set.type === type)
      .forEach((set, index) => {
        if (previous[index]) {
          result.set(set.id, previous[index])
        }
      })
  }
  return result
}

/** Longest exercise note kept (a line or two on a phone, not a diary page). */
export const MAX_EXERCISE_NOTE_LENGTH = 300

/** The day's note of an exercise in a workout (`''` = none; older workouts lack the map). */
export function exerciseNoteOf(
  workout: Pick<Workout, 'exerciseNotes'>,
  exerciseId: ID,
): string {
  const notes = workout.exerciseNotes
  // Own keys only: an id like "toString" must never read something from Object.prototype.
  return notes && Object.hasOwn(notes, exerciseId) ? notes[exerciseId] : ''
}

/** A day note as it is saved: trimmed and cut at `MAX_EXERCISE_NOTE_LENGTH` (`''` = none). */
export function cleanExerciseNote(text: string): string {
  return text.trim().slice(0, MAX_EXERCISE_NOTE_LENGTH).trim()
}

/**
 * The notes map with this exercise's note replaced: trimmed, cut at the limit, and an
 * empty text removes the entry (no `''` left behind).
 */
export function withExerciseNote(
  notes: Record<ID, string> | undefined,
  exerciseId: ID,
  text: string,
): Record<ID, string> {
  const note = cleanExerciseNote(text)
  const others = Object.entries(notes ?? {}).filter(([id]) => id !== exerciseId)
  return Object.fromEntries(note ? [...others, [exerciseId, note]] : others)
}

/** Reps in reserve offered on screen: 0, 1, 2 and 3 (meaning "3 or more"). */
export const RIR_OPTIONS = [0, 1, 2, 3] as const

/**
 * The routine target of an exercise in a workout: its own, or the one of the exercise it
 * was swapped in for (`Workout.swaps`, own keys only).
 */
export function targetFor<T>(
  targets: ReadonlyMap<ID, T>,
  workout: Pick<Workout, 'swaps'>,
  exerciseId: ID,
): T | undefined {
  const own = targets.get(exerciseId)
  if (own) {
    return own
  }
  const swaps = workout.swaps
  return swaps && Object.hasOwn(swaps, exerciseId)
    ? targets.get(swaps[exerciseId])
    : undefined
}

/** Most warm-up sets a routine item can ask for. */
export const MAX_WARMUP_SETS = 3

/**
 * Warm-up ramps (fraction of the first working load × reps), by number of sets. The load
 * climbs while the reps drop: the light sets rehearse the movement and warm the joints, the
 * last ones get close to the working load with few reps, so nothing tires before set 1.
 */
const WARMUP_RAMPS: Record<number, Array<[number, number]>> = {
  1: [[0.6, 5]],
  2: [
    [0.4, 8],
    [0.7, 3],
  ],
  3: [
    [0.4, 8],
    [0.6, 5],
    [0.8, 3],
  ],
}

/** One warm-up set: its load, its reps and the share of the working load it aims at. */
export type WarmupStep = { weightKg: number; reps: number; percent: number }

/**
 * A ramp of warm-up sets toward the first working load (`RoutineExercise.warmupSets` at the
 * start of a workout, and the suggestion of "+ Aquecimento"): each load rounded DOWN to the
 * equipment step and never under `minKg` (the bar). A step that would reach the working
 * load is dropped, so is one that repeats the load of the step before it (two sets with
 * the empty bar), and a load of 0 (bodyweight) gets no warm-up.
 */
export function warmupRamp(
  workingKg: number,
  count: number,
  stepKg: number,
  minKg = 0,
): WarmupStep[] {
  const ramp = WARMUP_RAMPS[Math.min(count, MAX_WARMUP_SETS)] ?? []
  if (workingKg <= 0 || stepKg <= 0) {
    return []
  }
  const steps: WarmupStep[] = []
  for (const [fraction, reps] of ramp) {
    const weightKg = Math.max(
      minKg,
      Math.round(Math.floor((workingKg * fraction) / stepKg) * stepKg * 100) / 100,
    )
    if (weightKg > 0 && weightKg < workingKg && weightKg !== steps.at(-1)?.weightKg) {
      steps.push({ weightKg, reps, percent: Math.round(fraction * 100) })
    }
  }
  return steps
}
