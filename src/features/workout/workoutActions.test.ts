import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDatabase, type EncoreDB } from '../../db/db'
import type { ID } from '../../db/types'
import { importTestProgram } from '../../test/fixtures'
import { removeRoutineExercise } from '../routines/routineActions'
import { listRoutinesWithExercises } from '../routines/routineQueries'
import {
  addExerciseToFinishedWorkout,
  addExerciseToWorkout,
  addSetToFinishedWorkout,
  addSet,
  correctExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  followWeightChange,
  logPastWorkout,
  pauseWorkoutTimer,
  removeExerciseFromWorkout,
  restoreSets,
  restoreWorkout,
  REOPEN_WINDOW_MS,
  resumeWorkoutTimer,
  setExerciseNote,
  setSetCompleted,
  setWorkoutDuration,
  startOrSwitchWorkout,
  swapExercise,
  startWorkout,
  startWorkoutTimer,
  toggleSetCompleted,
  undoCorrection,
  updateSet,
} from './workoutActions'
import {
  getActiveWorkout,
  getExerciseNote,
  getLastPerformance,
  listFinishedWorkouts,
  listRecentSessionSets,
  listWorkoutSets,
} from './workoutQueries'
import {
  groupSetsByExercise,
  MAX_EXERCISE_NOTE_LENGTH,
  targetFor,
  timerElapsedMs,
  workoutDurationMs,
} from './workoutStats'

let db: EncoreDB
let upperA: ID
let benchPress: ID

beforeEach(async () => {
  db = createDatabase(`encore-test-${crypto.randomUUID()}`)
  await importTestProgram(db)
  const [first] = await listRoutinesWithExercises(db)
  upperA = first.routine.id
  benchPress = first.items[0].exerciseId
})

afterEach(async () => {
  await db.delete()
})

describe('startWorkout', () => {
  it('free workout starts with no sets and becomes active', async () => {
    const workout = await startWorkout(db, null)

    expect(workout.endedAt).toBeNull()
    expect(await listWorkoutSets(db, workout.id)).toEqual([])
    expect((await getActiveWorkout(db))?.id).toBe(workout.id)
  })

  it('does not create a second workout if one is already in progress', async () => {
    const first = await startWorkout(db, null)
    const second = await startWorkout(db, upperA)

    expect(second.id).toBe(first.id)
    expect(await db.workouts.count()).toBe(1)
  })

  it('from the routine, creates the planned sets with the reference', async () => {
    const workout = await startWorkout(db, upperA)
    const sets = await listWorkoutSets(db, workout.id)

    // Upper A: 3 + 3 + 2 + 2 + 2 + 2 + 2 sets
    expect(sets).toHaveLength(16)
    const groups = groupSetsByExercise(sets)
    expect(groups).toHaveLength(7)
    expect(groups[0].sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [25, 8],
      [25, 8],
      [25, 8],
    ])
    // Scott Curl has no reference reps: uses the range minimum (6).
    expect(groups[5].sets[0]).toMatchObject({ weightKg: 15, reps: 6 })
    expect(sets.every((s) => s.completedAt === null && s.type === 'normal')).toBe(true)
  })

  it('in the next workout, fills in with what was done last time', async () => {
    const first = await startWorkout(db, upperA)
    const bench = (await listWorkoutSets(db, first.id)).filter(
      (s) => s.exerciseId === benchPress,
    )
    const done = [
      [30, 10],
      [30, 9],
      [27.5, 8],
    ]
    for (const [index, set] of bench.entries()) {
      await updateSet(db, set.id, { weightKg: done[index][0], reps: done[index][1] })
      await toggleSetCompleted(db, set.id)
    }
    await finishWorkout(db, first.id)

    const second = await startWorkout(db, upperA)
    const nextBench = (await listWorkoutSets(db, second.id)).filter(
      (s) => s.exerciseId === benchPress,
    )
    expect(nextBench.map((s) => [s.weightKg, s.reps])).toEqual(done)
  })
})

describe('sets', () => {
  it('addSet copies the previous set and marks the type', async () => {
    const workout = await startWorkout(db, upperA)

    const encore = await addSet(db, workout.id, benchPress, 'encore')

    expect(encore).toMatchObject({ weightKg: 25, reps: 8, type: 'encore' })
    const bench = (await listWorkoutSets(db, workout.id)).filter(
      (s) => s.exerciseId === benchPress,
    )
    expect(bench).toHaveLength(4)
  })

  it('addExerciseToWorkout creates a zeroed set for an exercise with no history', async () => {
    const workout = await startWorkout(db, null)

    const set = await addExerciseToWorkout(db, workout.id, benchPress)

    expect(set).toMatchObject({ weightKg: 0, reps: 0, position: 0 })
  })

  it('toggleSetCompleted marks and unmarks', async () => {
    const workout = await startWorkout(db, upperA)
    const [set] = await listWorkoutSets(db, workout.id)

    expect(await toggleSetCompleted(db, set.id)).toBe(true)
    expect((await db.setEntries.get(set.id))?.completedAt).toBeTypeOf('number')
    expect(await toggleSetCompleted(db, set.id)).toBe(false)
    expect((await db.setEntries.get(set.id))?.completedAt).toBeNull()
  })
})

describe('finish and delete', () => {
  it('finishWorkout writes endedAt and discards uncompleted sets', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)

    expect(await finishWorkout(db, workout.id)).toBe('finished')

    expect(await getActiveWorkout(db)).toBeUndefined()
    const finished = await listFinishedWorkouts(db)
    expect(finished.map((w) => w.id)).toEqual([workout.id])
    expect((await listWorkoutSets(db, workout.id)).map((s) => s.id)).toEqual([first.id])
  })

  it('finishWorkout with no completed sets discards the workout', async () => {
    const workout = await startWorkout(db, upperA)

    expect(await finishWorkout(db, workout.id)).toBe('discarded')

    expect(await getActiveWorkout(db)).toBeUndefined()
    expect(await listFinishedWorkouts(db)).toEqual([])
  })

  it('deleteWorkout soft-deletes the workout and the sets', async () => {
    const workout = await startWorkout(db, upperA)

    await deleteWorkout(db, workout.id)

    expect((await db.workouts.get(workout.id))?.deletedAt).toBeTypeOf('number')
    expect(await listWorkoutSets(db, workout.id)).toEqual([])
    expect(await db.setEntries.count()).toBe(16) // the rows are still there
  })
})

describe('workout timer', () => {
  it('starts stopped and starts only once', async () => {
    const workout = await startWorkout(db, upperA)
    expect(workout).toMatchObject({ timerStartedAt: null, timerStoppedAt: null })

    await startWorkoutTimer(db, workout.id)
    const started = (await db.workouts.get(workout.id))?.timerStartedAt
    expect(started).toBeTypeOf('number')

    // Starting again does not "reset" the timer.
    await startWorkoutTimer(db, workout.id)
    expect((await db.workouts.get(workout.id))?.timerStartedAt).toBe(started)
  })

  it('completing the first set starts the timer at that moment; later sets and undoing do not touch it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000_000)
      const workout = await startWorkout(db, upperA)
      const [first, second] = await listWorkoutSets(db, workout.id)

      vi.setSystemTime(1_300_000) // 5 min warming up before the first set
      await setSetCompleted(db, first.id, true)
      expect((await db.workouts.get(workout.id))?.timerStartedAt).toBe(1_300_000)

      vi.setSystemTime(1_400_000)
      await setSetCompleted(db, second.id, true)
      await setSetCompleted(db, first.id, false)
      expect((await db.workouts.get(workout.id))?.timerStartedAt).toBe(1_300_000)
    } finally {
      vi.useRealTimers()
    }
  })

  it('completing a set keeps a timer the user already started (or paused)', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await startWorkoutTimer(db, workout.id)
    await pauseWorkoutTimer(db, workout.id)
    const before = (await db.workouts.get(workout.id))!

    await setSetCompleted(db, first.id, true)

    const after = (await db.workouts.get(workout.id))!
    expect(after.timerStartedAt).toBe(before.timerStartedAt)
    expect(after.timerPausedAt).toBe(before.timerPausedAt)
  })

  it('pausing freezes the clock and resuming continues from where it stopped', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000_000)
      const workout = await startWorkout(db, upperA)
      await startWorkoutTimer(db, workout.id)

      vi.setSystemTime(1_000_000 + 60_000) // 1 min of workout
      await pauseWorkoutTimer(db, workout.id)
      vi.setSystemTime(1_000_000 + 360_000) // 5 min paused (bathroom)
      const paused = (await db.workouts.get(workout.id))!
      expect(timerElapsedMs(paused, Date.now())).toBe(60_000)

      await resumeWorkoutTimer(db, workout.id)
      const resumed = (await db.workouts.get(workout.id))!
      expect(resumed.timerPausedAt).toBeNull()
      expect(timerElapsedMs(resumed, Date.now())).toBe(60_000)

      vi.setSystemTime(1_000_000 + 420_000) // 1 more min running
      expect(timerElapsedMs(resumed, Date.now())).toBe(120_000)
    } finally {
      vi.useRealTimers()
    }
  })

  it('finishing with the timer paused uses the moment of the pause', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000_000)
      const workout = await startWorkout(db, upperA)
      await startWorkoutTimer(db, workout.id)
      const [first] = await listWorkoutSets(db, workout.id)
      await toggleSetCompleted(db, first.id)

      vi.setSystemTime(1_000_000 + 90_000)
      await pauseWorkoutTimer(db, workout.id)
      vi.setSystemTime(1_000_000 + 600_000)
      await finishWorkout(db, workout.id)

      const finished = (await db.workouts.get(workout.id))!
      expect(workoutDurationMs(finished)).toBe(90_000)
    } finally {
      vi.useRealTimers()
    }
  })

  it('pausing and resuming when not running/paused does nothing', async () => {
    const workout = await startWorkout(db, upperA)

    await pauseWorkoutTimer(db, workout.id) // not started
    await resumeWorkoutTimer(db, workout.id) // not paused

    expect((await db.workouts.get(workout.id))?.timerPausedAt ?? null).toBeNull()
  })

  it('finishing the workout stops the timer that is still running', async () => {
    const workout = await startWorkout(db, upperA)
    await startWorkoutTimer(db, workout.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)

    await finishWorkout(db, workout.id)

    const finished = await db.workouts.get(workout.id)
    expect(finished?.timerStoppedAt).toBe(finished?.endedAt)
  })
})

describe('a workout forgotten open', () => {
  const HOUR = 60 * 60 * 1000

  afterEach(() => {
    vi.useRealTimers()
  })

  /** Opens Upper A at `start` and completes its first set 40 minutes later. */
  async function trainAt(start: number) {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(start)
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    vi.setSystemTime(start + 40 * 60_000)
    await setSetCompleted(db, first.id, true)
    return workout
  }

  it('finished the next morning, it ends at its last set, not 18 hours later', async () => {
    const start = new Date(2026, 10, 2, 18, 0).getTime()
    const workout = await trainAt(start)

    vi.setSystemTime(start + 18 * HOUR)
    await finishWorkout(db, workout.id)

    const finished = (await db.workouts.get(workout.id))!
    expect(finished.endedAt).toBe(start + 40 * 60_000)
    expect(finished.timerStoppedAt).toBe(start + 40 * 60_000)
    // The first set started the timer at its own time: one set, no time between sets.
    expect(workoutDurationMs(finished)).toBeLessThan(HOUR)
  })

  it('finished within the hour (cardio, a chat) it ends now, as before', async () => {
    const start = new Date(2026, 10, 2, 18, 0).getTime()
    const workout = await trainAt(start)

    vi.setSystemTime(start + 80 * 60_000) // 40 min after the last set
    await finishWorkout(db, workout.id)

    expect((await db.workouts.get(workout.id))?.endedAt).toBe(start + 80 * 60_000)
  })

  it('a pause made after the last set of a forgotten workout does not stretch it', async () => {
    const start = new Date(2026, 10, 2, 18, 0).getTime()
    const workout = await trainAt(start)
    vi.setSystemTime(start + 5 * HOUR)
    await pauseWorkoutTimer(db, workout.id)

    vi.setSystemTime(start + 18 * HOUR)
    await finishWorkout(db, workout.id)

    const finished = (await db.workouts.get(workout.id))!
    expect(finished.timerStoppedAt).toBe(start + 40 * 60_000)
    expect(finished.timerPausedAt ?? null).toBeNull()
  })
})

describe('correcting the duration of a finished workout', () => {
  it('with the timer, it stops that long after it started; the start never moves', async () => {
    const workout = await startWorkout(db, upperA)
    await startWorkoutTimer(db, workout.id)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    const before = (await db.workouts.get(workout.id))!

    await setWorkoutDuration(db, workout.id, 55)

    const after = (await db.workouts.get(workout.id))!
    expect(workoutDurationMs(after)).toBe(55 * 60_000)
    expect(after.startedAt).toBe(before.startedAt)
    expect(after.timerStartedAt).toBe(before.timerStartedAt)
  })

  it('without the timer, the workout ends that long after it was opened', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    // A workout from before the timer started on its own.
    await db.workouts.update(workout.id, { timerStartedAt: null, timerStoppedAt: null })

    await setWorkoutDuration(db, workout.id, 70)

    const after = (await db.workouts.get(workout.id))!
    expect(after.endedAt).toBe(after.startedAt + 70 * 60_000)
    expect(workoutDurationMs(after)).toBe(70 * 60_000)
  })

  it('keeps the duration between 1 minute and 24 hours, and leaves an open workout alone', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)

    await setWorkoutDuration(db, workout.id, 30)
    expect((await db.workouts.get(workout.id))?.timerStoppedAt).toBeNull()

    await finishWorkout(db, workout.id)
    await setWorkoutDuration(db, workout.id, 0)
    expect(workoutDurationMs((await db.workouts.get(workout.id))!)).toBe(60_000)
    await setWorkoutDuration(db, workout.id, 99_999)
    expect(workoutDurationMs((await db.workouts.get(workout.id))!)).toBe(24 * 60 * 60_000)
  })
})

describe('editing a finished workout', () => {
  /** Upper A with the first bench press set completed (load changed to `weightKg`), finished. */
  async function finishedWorkout(weightKg: number) {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await updateSet(db, first.id, { weightKg })
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id)
    return (await db.workouts.get(workout.id))!
  }

  it('a set added later copies the last working set and is completed at the end of the workout', async () => {
    const workout = await finishedWorkout(30)

    const added = await addSetToFinishedWorkout(db, workout.id, benchPress)

    expect(added).toMatchObject({
      exerciseId: benchPress,
      weightKg: 30,
      type: 'normal',
      completedAt: workout.endedAt,
    })
  })

  it('a set added to an old workout does not make it the "last time"', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000_000)
      const old = await finishedWorkout(30)
      vi.setSystemTime(9_000_000)
      const recent = await finishedWorkout(40)

      vi.setSystemTime(20_000_000) // editing the old one today
      await addSetToFinishedWorkout(db, old.id, benchPress)

      expect((await getLastPerformance(db, benchPress))?.workoutId).toBe(recent.id)
    } finally {
      vi.useRealTimers()
    }
  })

  it('refuses a workout that is still in progress', async () => {
    const workout = await startWorkout(db, upperA)

    await expect(addSetToFinishedWorkout(db, workout.id, benchPress)).rejects.toThrow()
    await expect(
      addExerciseToFinishedWorkout(db, workout.id, benchPress),
    ).rejects.toThrow()
  })

  it('an exercise added to an old workout is filled with what came BEFORE it, at its end', async () => {
    // An exercise of Upper B that Upper A does not have.
    const [routineA, routineB] = await listRoutinesWithExercises(db)
    const inA = new Set(routineA.items.map((item) => item.exerciseId))
    const other = routineB.items.find((item) => !inA.has(item.exerciseId))!
    /** Upper B with that exercise's first set done at `weightKg`, finished. */
    async function trainOther(weightKg: number) {
      const workout = await startWorkout(db, routineB.routine.id)
      const set = (await listWorkoutSets(db, workout.id)).find(
        (entry) => entry.exerciseId === other.exerciseId,
      )!
      await updateSet(db, set.id, { weightKg, reps: 10 })
      await toggleSetCompleted(db, set.id)
      await finishWorkout(db, workout.id)
    }
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(1_000_000)
      await trainOther(50)
      vi.setSystemTime(5_000_000)
      const old = await finishedWorkout(30)
      vi.setSystemTime(9_000_000)
      await trainOther(60)

      vi.setSystemTime(20_000_000) // fixing the old workout today
      const added = await addExerciseToFinishedWorkout(db, old.id, other.exerciseId)

      // 50 kg, from before that workout; never the 60 kg done after it.
      expect(added).toMatchObject({
        workoutId: old.id,
        exerciseId: other.exerciseId,
        weightKg: 50,
        reps: 10,
        type: 'normal',
        completedAt: old.endedAt,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('an exercise never done before that workout starts at 0 × 0', async () => {
    const workout = await finishedWorkout(30)
    const [, routineB] = await listRoutinesWithExercises(db)
    const never = routineB.items.at(-1)!.exerciseId

    const added = await addExerciseToFinishedWorkout(db, workout.id, never)

    expect(added).toMatchObject({ weightKg: 0, reps: 0, completedAt: workout.endedAt })
  })
})

describe('the weekly goal kept on a finished workout', () => {
  it('finishing keeps the goal given; without one, nothing is kept', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    await finishWorkout(db, workout.id, 4)
    expect((await db.workouts.get(workout.id))?.weeklyGoal).toBe(4)

    const other = await startWorkout(db, upperA)
    const [set] = await listWorkoutSets(db, other.id)
    await toggleSetCompleted(db, set.id)
    await finishWorkout(db, other.id)
    expect(await db.workouts.get(other.id)).not.toHaveProperty('weeklyGoal')
  })

  it('a past workout keeps the goal of when it was logged', async () => {
    const past = await logPastWorkout(db, {
      routineId: null,
      startedAt: Date.now() - 48 * 3_600_000,
      minutes: 60,
      weeklyGoal: 3,
    })
    expect(past.weeklyGoal).toBe(3)
  })
})

describe('logging a past workout', () => {
  const HOUR = 3_600_000
  afterEach(() => {
    vi.useRealTimers()
  })

  /** Upper A with every bench press set done at `weightKg`, finished. */
  async function trainBench(weightKg: number) {
    const workout = await startWorkout(db, upperA)
    for (const set of await listWorkoutSets(db, workout.id)) {
      if (set.exerciseId === benchPress) {
        await updateSet(db, set.id, { weightKg })
        await toggleSetCompleted(db, set.id)
      }
    }
    await finishWorkout(db, workout.id)
    return workout
  }

  it('is born finished, its routine sets done at its end with what came BEFORE that day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(10 * HOUR)
    await trainBench(30)
    vi.setSystemTime(50 * HOUR)
    const later = await trainBench(40)

    vi.setSystemTime(100 * HOUR)
    const past = await logPastWorkout(db, {
      routineId: upperA,
      startedAt: 20 * HOUR,
      minutes: 75,
    })

    expect(past).toMatchObject({ startedAt: 20 * HOUR, endedAt: 20 * HOUR + 75 * 60_000 })
    const sets = await listWorkoutSets(db, past.id)
    // Every planned set, completed at the end, warm-ups left out.
    expect(sets.length).toBeGreaterThan(0)
    expect(sets.every((set) => set.completedAt === past.endedAt)).toBe(true)
    expect(sets.every((set) => set.type === 'normal')).toBe(true)
    // 30 kg (the workout before it), never the 40 kg of the one after it.
    const bench = sets.filter((set) => set.exerciseId === benchPress)
    expect(bench.map((set) => set.weightKg)).toEqual([30, 30, 30])
    // It does not become "last time": the later workout still is.
    expect((await getLastPerformance(db, benchPress, undefined, upperA))?.workoutId).toBe(
      later.id,
    )
  })

  it('can be logged with a workout in progress, which stays the open one', async () => {
    const open = await startWorkout(db, upperA)

    const past = await logPastWorkout(db, {
      routineId: null,
      startedAt: Date.now() - 3 * HOUR,
      minutes: 60,
    })

    expect((await getActiveWorkout(db))?.id).toBe(open.id)
    // A free workout has no sets: they are added on its detail.
    expect(await listWorkoutSets(db, past.id)).toEqual([])
  })

  it('never ends in the future, and the duration is kept between 1 min and a day', async () => {
    await expect(
      logPastWorkout(db, {
        routineId: null,
        startedAt: Date.now() - 30 * 60_000,
        minutes: 60,
      }),
    ).rejects.toThrow()
    expect(await listFinishedWorkouts(db)).toEqual([])

    const long = await logPastWorkout(db, {
      routineId: null,
      startedAt: Date.now() - 3 * 24 * HOUR,
      minutes: 99_999,
    })
    expect(long.endedAt! - long.startedAt).toBe(24 * HOUR)
  })
})

describe('exercise notes', () => {
  it('saves, replaces and deletes the note of one exercise without touching the others', async () => {
    const workout = await startWorkout(db, upperA)

    await setExerciseNote(db, workout.id, benchPress, '  pegada fechada  ')
    await setExerciseNote(db, workout.id, 'other-exercise', 'banco 4')
    expect((await db.workouts.get(workout.id))?.exerciseNotes).toEqual({
      [benchPress]: 'pegada fechada',
      'other-exercise': 'banco 4',
    })

    await setExerciseNote(db, workout.id, benchPress, 'ombro incomodou')
    expect(await getExerciseNote(db, workout.id, benchPress)).toBe('ombro incomodou')

    await setExerciseNote(db, workout.id, benchPress, '   ')
    expect((await db.workouts.get(workout.id))?.exerciseNotes).toEqual({
      'other-exercise': 'banco 4',
    })
  })

  it('cuts a note at the limit', async () => {
    const workout = await startWorkout(db, upperA)

    await setExerciseNote(db, workout.id, benchPress, 'x'.repeat(500))

    expect(await getExerciseNote(db, workout.id, benchPress)).toHaveLength(
      MAX_EXERCISE_NOTE_LENGTH,
    )
  })

  it('two notes saved at the same time both survive', async () => {
    const workout = await startWorkout(db, upperA)

    await Promise.all([
      setExerciseNote(db, workout.id, 'a', 'first'),
      setExerciseNote(db, workout.id, 'b', 'second'),
    ])

    expect((await db.workouts.get(workout.id))?.exerciseNotes).toEqual({
      a: 'first',
      b: 'second',
    })
  })

  it('reads no note from a workout without notes, a missing one or a deleted one', async () => {
    const workout = await startWorkout(db, upperA)
    expect(await getExerciseNote(db, workout.id, benchPress)).toBe('')
    expect(await getExerciseNote(db, 'missing', benchPress)).toBe('')

    await setExerciseNote(db, workout.id, benchPress, 'pegada fechada')
    await deleteWorkout(db, workout.id)
    expect(await getExerciseNote(db, workout.id, benchPress)).toBe('')
  })
})

describe('undo that no longer makes sense', () => {
  it('does not bring sets back into a workout discarded meanwhile', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    // Remove the exercise (its sets go), then finish: nothing done → discarded.
    const removed = await removeExerciseFromWorkout(db, workout.id, first.exerciseId)
    await finishWorkout(db, workout.id)

    await restoreSets(db, removed)

    expect((await db.setEntries.get(first.id))?.deletedAt).not.toBeNull()
    expect(await getLastPerformance(db, first.exerciseId)).toBeNull()
  })

  it('does not bring a pending set back into a workout finished meanwhile', async () => {
    const workout = await startWorkout(db, upperA)
    const [first, second] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)
    const deleted = await deleteSet(db, second.id) // pending
    await finishWorkout(db, workout.id)

    await restoreSets(db, [deleted])

    expect((await db.setEntries.get(second.id))?.deletedAt).not.toBeNull()
  })
})

describe('undoing deletions', () => {
  it('removing an exercise returns the ids and restoreSets brings the sets back', async () => {
    const workout = await startWorkout(db, upperA)
    const before = await listWorkoutSets(db, workout.id)

    const removed = await removeExerciseFromWorkout(db, workout.id, benchPress)
    expect(removed.length).toBeGreaterThan(0)
    expect(await listWorkoutSets(db, workout.id)).toHaveLength(
      before.length - removed.length,
    )

    await restoreSets(db, removed)

    expect(await listWorkoutSets(db, workout.id)).toHaveLength(before.length)
  })

  it('restoreWorkout undoes deleteWorkout (workout and sets)', async () => {
    const workout = await startWorkout(db, upperA)
    const before = await listWorkoutSets(db, workout.id)

    const setIds = await deleteWorkout(db, workout.id)
    expect(await getActiveWorkout(db)).toBeFalsy()

    await restoreWorkout(db, workout.id, setIds)

    expect((await getActiveWorkout(db))?.id).toBe(workout.id)
    expect(await listWorkoutSets(db, workout.id)).toHaveLength(before.length)
  })
})

describe('load that carries over to the next sets', () => {
  it('pending sets with the old load move to the new one; hand-adjusted ones stay', async () => {
    const workout = await startWorkout(db, upperA)
    const sets = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === benchPress && set.type === 'normal',
    )
    const [first, second, third] = sets
    // The 3rd was already adjusted by the user (different load): it must not change.
    await updateSet(db, third.id, { weightKg: 20 })
    const oldKg = first.weightKg

    await updateSet(db, first.id, { weightKg: oldKg + 5 })
    const changed = await followWeightChange(db, first, oldKg, oldKg + 5)

    expect(changed).toBe(1)
    const after = await listWorkoutSets(db, workout.id)
    expect(after.find((set) => set.id === second.id)?.weightKg).toBe(oldKg + 5)
    expect(after.find((set) => set.id === third.id)?.weightKg).toBe(20)
  })
})

describe('switching workouts and atomicity', () => {
  it('double tap on complete does not complete twice (the second undoes it)', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)

    const results = await Promise.all([
      toggleSetCompleted(db, first.id),
      toggleSetCompleted(db, first.id),
    ])

    expect(results).toEqual([true, false])
  })

  it('startOrSwitchWorkout: continues the same one, switches if nothing was done, blocks if there were sets', async () => {
    const [, second] = await listRoutinesWithExercises(db)
    const a = await startOrSwitchWorkout(db, upperA)
    expect(a.status).toBe('started')
    const again = await startOrSwitchWorkout(db, upperA)
    expect(again.status === 'started' && again.workout.id).toBe(
      a.status === 'started' && a.workout.id,
    )

    // No completed set: switching routines discards the open workout.
    const switched = await startOrSwitchWorkout(db, second.routine.id)
    expect(switched.status).toBe('started')

    // With one completed set, switching is blocked.
    if (switched.status !== 'started') throw new Error('esperava started')
    const [set] = await listWorkoutSets(db, switched.workout.id)
    await toggleSetCompleted(db, set.id)
    const blocked = await startOrSwitchWorkout(db, upperA)
    expect(blocked.status).toBe('blocked')
  })

  it('setSetCompleted: a double tap asks for the same state twice, so the set stays completed', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)

    const results = await Promise.all([
      setSetCompleted(db, first.id, true),
      setSetCompleted(db, first.id, true),
    ])

    expect(results).toEqual([true, false])
    expect((await db.setEntries.get(first.id))?.completedAt).not.toBeNull()
  })

  it('startOrSwitchWorkout: a running timer also counts as begun, so switching is blocked', async () => {
    const [, second] = await listRoutinesWithExercises(db)
    const workout = await startWorkout(db, upperA)
    await startWorkoutTimer(db, workout.id)

    const result = await startOrSwitchWorkout(db, second.routine.id)

    expect(result.status).toBe('blocked')
    expect((await getActiveWorkout(db))?.id).toBe(workout.id)
  })

  it('startOrSwitchWorkout: a workout only opened long ago is replaced by a fresh one', async () => {
    const opened = await startWorkout(db, upperA)
    // Opened just to look, three hours ago (e.g. on another day).
    await db.workouts.update(opened.id, {
      startedAt: Date.now() - REOPEN_WINDOW_MS - 60_000,
    })

    const result = await startOrSwitchWorkout(db, upperA)

    if (result.status !== 'started') throw new Error('expected started')
    expect(result.workout.id).not.toBe(opened.id)
    expect(Date.now() - result.workout.startedAt).toBeLessThan(5_000)
    expect((await db.workouts.get(opened.id))?.deletedAt).not.toBeNull()
  })

  it('a routine edited after it was opened starts from the edited routine, not the old sets', async () => {
    const opened = await startWorkout(db, upperA)
    const before = (await listWorkoutSets(db, opened.id)).length
    // The user goes back, removes an exercise from the routine and taps it again.
    const [first] = (await listRoutinesWithExercises(db))[0].items
    await new Promise((resolve) => setTimeout(resolve, 5))
    await removeRoutineExercise(db, first.id)

    const result = await startOrSwitchWorkout(db, upperA)

    if (result.status !== 'started') throw new Error('expected started')
    expect(result.workout.id).not.toBe(opened.id)
    expect((await listWorkoutSets(db, result.workout.id)).length).toBeLessThan(before)
    expect((await db.workouts.get(opened.id))?.deletedAt).not.toBeNull()
  })

  it('an untouched routine reopens the same open workout', async () => {
    const opened = await startWorkout(db, upperA)

    const result = await startOrSwitchWorkout(db, upperA)

    if (result.status !== 'started') throw new Error('expected started')
    expect(result.workout.id).toBe(opened.id)
  })

  it('does not start a workout from a routine that no longer exists', async () => {
    await expect(startWorkout(db, 'rotina-inexistente')).rejects.toThrow()
  })
})

describe('recent sessions of an exercise', () => {
  it('returns only the last N workouts, oldest first, without the current one', async () => {
    for (const weightKg of [40, 45, 50]) {
      const workout = await startWorkout(db, upperA)
      const [first] = await listWorkoutSets(db, workout.id)
      await updateSet(db, first.id, { weightKg })
      await toggleSetCompleted(db, first.id)
      await finishWorkout(db, workout.id)
    }
    const current = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, current.id)
    await toggleSetCompleted(db, first.id)

    const sessions = await listRecentSessionSets(db, benchPress, current.id, 2)

    expect(sessions.map((sets) => sets.map((set) => set.weightKg))).toEqual([[45], [50]])
  })
})

describe('"last time" from the same routine', () => {
  it('Upper A is pre-filled from the last Upper A, not from Upper B', async () => {
    const routines = await listRoutinesWithExercises(db)
    const upperB = routines.find((entry) => entry.routine.name === 'Upper B')!.routine.id

    // Upper A, heavy: bench 85 × 8.
    const heavy = await startWorkout(db, upperA)
    const [heavySet] = await listWorkoutSets(db, heavy.id)
    await updateSet(db, heavySet.id, { weightKg: 85, reps: 8 })
    await toggleSetCompleted(db, heavySet.id)
    await finishWorkout(db, heavy.id)

    // Upper B, light and more recent: bench 70 × 12.
    const light = await startWorkout(db, upperB)
    const lightSet = await addExerciseToWorkout(db, light.id, benchPress)
    await updateSet(db, lightSet.id, { weightKg: 70, reps: 12 })
    await toggleSetCompleted(db, lightSet.id)
    await finishWorkout(db, light.id)

    const next = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, next.id)
    expect(first).toMatchObject({ exerciseId: benchPress, weightKg: 85, reps: 8 })
    expect((await getLastPerformance(db, benchPress, next.id, upperA))?.workoutId).toBe(
      heavy.id,
    )
    // A free workout (no routine) takes the most recent time anywhere.
    expect((await getLastPerformance(db, benchPress, next.id))?.workoutId).toBe(light.id)
    // So do the recent sessions behind the suggestion and the plateau check.
    const sessions = await listRecentSessionSets(db, benchPress, next.id, 8, upperA)
    expect(sessions.map((sets) => sets.map((set) => set.weightKg))).toEqual([[85]])
  })

  it('a routine that never had the exercise falls back to any routine', async () => {
    const routines = await listRoutinesWithExercises(db)
    const upperB = routines.find((entry) => entry.routine.name === 'Upper B')!.routine.id
    const heavy = await startWorkout(db, upperA)
    const [heavySet] = await listWorkoutSets(db, heavy.id)
    await toggleSetCompleted(db, heavySet.id)
    await finishWorkout(db, heavy.id)

    const light = await startWorkout(db, upperB)
    const added = await addExerciseToWorkout(db, light.id, benchPress)

    expect(added.weightKg).toBe(heavySet.weightKg)
  })
})

describe('the drops of a drop set', () => {
  it('are saved with the set, within the limits; an empty list removes them', async () => {
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)

    await updateSet(db, first.id, {
      drops: [
        { weightKg: 20, reps: 8 },
        { weightKg: 5000, reps: 6 },
      ],
    })
    expect((await db.setEntries.get(first.id))!.drops).toEqual([
      { weightKg: 20, reps: 8 },
      { weightKg: 1000, reps: 6 },
    ])

    await updateSet(db, first.id, { drops: [] })
    expect((await db.setEntries.get(first.id))!.drops).toBeUndefined()
    // Saving only the load leaves the drops alone.
    await updateSet(db, first.id, { drops: [{ weightKg: 20, reps: 8 }] })
    await updateSet(db, first.id, { weightKg: 30 })
    expect((await db.setEntries.get(first.id))!.drops).toHaveLength(1)
  })

  it('stay behind when a pending set moves to a substitute exercise', async () => {
    const routines = await listRoutinesWithExercises(db)
    const substitute = routines.find((entry) => entry.routine.name === 'Lower A')!
      .items[0].exerciseId
    const workout = await startWorkout(db, upperA)
    const bench = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === benchPress,
    )
    await updateSet(db, bench[1].id, { drops: [{ weightKg: 20, reps: 8 }] })

    await swapExercise(db, workout.id, benchPress, substitute)

    expect((await db.setEntries.get(bench[1].id))!.drops).toBeUndefined()
  })
})

describe('swapping an exercise (the machine is taken)', () => {
  it('moves only the pending sets, in place, and remembers the original for the target', async () => {
    const routines = await listRoutinesWithExercises(db)
    const substitute = routines.find((entry) => entry.routine.name === 'Lower A')!
      .items[0].exerciseId
    const workout = await startWorkout(db, upperA)
    const bench = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === benchPress,
    )
    await toggleSetCompleted(db, bench[0].id)

    const moved = await swapExercise(db, workout.id, benchPress, substitute)

    expect(moved).toBe(bench.length - 1)
    const after = await listWorkoutSets(db, workout.id)
    expect(after.find((set) => set.id === bench[0].id)?.exerciseId).toBe(benchPress)
    for (const set of bench.slice(1)) {
      const now = after.find((item) => item.id === set.id)
      expect(now).toMatchObject({ exerciseId: substitute, position: set.position })
    }
    const saved = (await db.workouts.get(workout.id))!
    expect(saved.swaps).toEqual({ [substitute]: benchPress })
    const targets = new Map([[benchPress, 'bench target']])
    expect(targetFor(targets, saved, substitute)).toBe('bench target')
  })

  it('swapping the substitute again still points at the routine exercise', async () => {
    const routines = await listRoutinesWithExercises(db)
    const [first, second] = routines.find(
      (entry) => entry.routine.name === 'Lower A',
    )!.items
    const workout = await startWorkout(db, upperA)

    await swapExercise(db, workout.id, benchPress, first.exerciseId)
    await swapExercise(db, workout.id, first.exerciseId, second.exerciseId)

    expect((await db.workouts.get(workout.id))?.swaps?.[second.exerciseId]).toBe(
      benchPress,
    )
  })
})

describe('sets logged on the wrong exercise', () => {
  async function otherExercise(index = 0) {
    const routines = await listRoutinesWithExercises(db)
    return routines.find((entry) => entry.routine.name === 'Lower A')!.items[index]
      .exerciseId
  }

  /** A finished Upper A with two bench press sets done, a RIR and a note. */
  async function finishedBench() {
    const workout = await startWorkout(db, upperA)
    const [first, second] = await listWorkoutSets(db, workout.id)
    await updateSet(db, first.id, { weightKg: 32.5, reps: 9, rir: 1 })
    await toggleSetCompleted(db, first.id)
    await toggleSetCompleted(db, second.id)
    await setExerciseNote(db, workout.id, benchPress, 'felt light')
    await finishWorkout(db, workout.id)
    return { workout, before: await listWorkoutSets(db, workout.id) }
  }

  it('moves the done sets as they are, with the note, and "last time" follows', async () => {
    const right = await otherExercise()
    const { workout, before } = await finishedBench()

    await correctExercise(db, workout.id, benchPress, right)

    const after = await listWorkoutSets(db, workout.id)
    expect(after).toHaveLength(2)
    after.forEach((set, index) => {
      const { weightKg, reps, rir, completedAt, position } = before[index]
      expect(set).toMatchObject({
        exerciseId: right,
        weightKg,
        reps,
        completedAt,
        position,
      })
      expect(set.rir ?? null).toBe(rir ?? null)
    })
    expect(await getExerciseNote(db, workout.id, right)).toBe('felt light')
    expect(await getExerciseNote(db, workout.id, benchPress)).toBe('')
    expect(await getLastPerformance(db, benchPress, 'none', upperA)).toBeNull()
    expect((await getLastPerformance(db, right, 'none', upperA))?.sets).toHaveLength(2)
  })

  it('undo puts everything back, and only the sets that had moved', async () => {
    const right = await otherExercise()
    const { workout, before } = await finishedBench()
    // The right exercise was already in the workout, with a set and a note of its own.
    const own = await addSetToFinishedWorkout(db, workout.id, right)
    await setExerciseNote(db, workout.id, right, 'own note')

    const correction = await correctExercise(db, workout.id, benchPress, right)
    expect(groupSetsByExercise(await listWorkoutSets(db, workout.id))).toHaveLength(1)
    expect(await getExerciseNote(db, workout.id, right)).toBe('own note\nfelt light')

    await undoCorrection(db, correction!)

    const after = await listWorkoutSets(db, workout.id)
    expect(after.filter((set) => set.exerciseId === benchPress)).toHaveLength(2)
    expect(after.find((set) => set.id === own.id)?.exerciseId).toBe(right)
    expect(after[0].rir).toBe(before[0].rir)
    expect(await getExerciseNote(db, workout.id, benchPress)).toBe('felt light')
    expect(await getExerciseNote(db, workout.id, right)).toBe('own note')
  })

  it('mid-workout the pending sets go too and keep the target of the routine', async () => {
    const [right, other] = [await otherExercise(0), await otherExercise(1)]
    const workout = await startWorkout(db, upperA)
    const [first] = await listWorkoutSets(db, workout.id)
    await toggleSetCompleted(db, first.id)

    await correctExercise(db, workout.id, benchPress, right)
    await correctExercise(db, workout.id, right, other)

    const sets = await listWorkoutSets(db, workout.id)
    expect(sets.filter((set) => set.exerciseId === other)).toHaveLength(3)
    expect((await db.workouts.get(workout.id))?.swaps).toEqual({ [other]: benchPress })

    // Back to the routine's own exercise: there is no swap left to remember.
    await correctExercise(db, workout.id, other, benchPress)
    expect((await db.workouts.get(workout.id))?.swaps).toEqual({})
  })

  it('changes nothing for the same exercise or one that is not in the workout', async () => {
    const { workout } = await finishedBench()

    expect(await correctExercise(db, workout.id, benchPress, benchPress)).toBeNull()
    expect(
      await correctExercise(db, workout.id, await otherExercise(), benchPress),
    ).toBeNull()
  })
})

describe('warm-up sets from the routine', () => {
  it('a routine item with warm-up sets opens with a ramp before the working sets', async () => {
    const [first] = (await listRoutinesWithExercises(db))[0].items
    await db.routineExercises.update(first.id, { warmupSets: 2 })

    const { workout } = await startOrSwitchWorkout(db, upperA).then((result) => {
      if (result.status !== 'started') throw new Error('blocked')
      return result
    })

    const sets = (await listWorkoutSets(db, workout.id)).filter(
      (set) => set.exerciseId === first.exerciseId,
    )
    // Bench press, reference 25 kg on a 20 kg bar: 40% and 70% are both the empty bar,
    // and the same load twice is one warm-up set.
    expect(sets.map((set) => [set.type, set.weightKg, set.reps])).toEqual([
      ['warmup', 20, 8],
      ['normal', 25, 8],
      ['normal', 25, 8],
      ['normal', 25, 8],
    ])
  })
})
