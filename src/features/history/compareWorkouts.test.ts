import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { SetEntry } from '../../db/types'
import { workoutVolumeKg } from '../workout/workoutVolume'
import {
  compareWorkouts,
  exercisesProgressed,
  volumeChangePercent,
} from './compareWorkouts'

function set(
  weightKg: number,
  reps: number,
  type: SetEntry['type'] = 'normal',
): SetEntry {
  return {
    id: crypto.randomUUID(),
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    workoutId: 'w',
    exerciseId: 'e',
    position: 0,
    weightKg,
    reps,
    type,
    completedAt: 1,
  }
}

/** Sets with their volume as a barbell exercise (load × reps). */
function done(sets: SetEntry[]) {
  return { sets, volumeKg: workoutVolumeKg(sets, () => traitsOf(undefined), null) }
}

/** Workout that lasted `minutes` minutes (timer started and stopped). */
function workout(minutes: number) {
  return {
    startedAt: 0,
    endedAt: minutes * 60_000,
    timerStartedAt: 0,
    timerStoppedAt: minutes * 60_000,
  }
}

describe('compareWorkouts', () => {
  it('shows how much volume, sets and duration changed', () => {
    const previous = { workout: workout(60), ...done([set(25, 8), set(25, 8)]) } // 400 kg
    const today = {
      workout: workout(55),
      ...done([set(25, 10), set(25, 10), set(25, 8)]),
    } // 700 kg

    expect(compareWorkouts(today, previous)).toEqual({
      volumeKg: 300,
      sets: 1,
      durationMin: -5,
    })
  })

  it('warm-up is not part of the comparison', () => {
    const previous = { workout: workout(50), ...done([set(25, 8)]) }
    const today = { workout: workout(50), ...done([set(25, 8), set(12.5, 8, 'warmup')]) }

    expect(compareWorkouts(today, previous)).toEqual({
      volumeKg: 0,
      sets: 0,
      durationMin: 0,
    })
  })
})

describe('volumeChangePercent', () => {
  it('is the whole-percent change of volume against the previous time', () => {
    const previous = done([set(25, 8), set(25, 8)]) // 400 kg
    expect(volumeChangePercent(done([set(27, 8), set(27, 8)]), previous)).toBe(8)
    expect(volumeChangePercent(done([set(25, 8), set(25, 7)]), previous)).toBe(-6)
    expect(volumeChangePercent(done([set(25, 8), set(25, 8)]), previous)).toBe(0)
  })

  it('without volume last time (bodyweight only) there is no percentage', () => {
    expect(volumeChangePercent(done([set(10, 8)]), done([set(0, 12)]))).toBeNull()
  })
})

describe('exercisesProgressed', () => {
  const on = (exerciseId: string, sets: SetEntry[]) =>
    sets.map((entry) => ({ ...entry, exerciseId }))

  it('a load jump with fewer reps is progress (the volume drop is not)', () => {
    const before = done(on('bench', [set(60, 12), set(60, 12), set(60, 12)]))
    const after = done(on('bench', [set(62.5, 8), set(62.5, 8), set(62.5, 8)]))

    expect(exercisesProgressed(after, before)).toEqual({ progressed: 1, total: 1 })
    expect(volumeChangePercent(after, before)).toBeLessThan(0)
  })

  it('in an assisted exercise less help is progress, and more help is not', () => {
    const more = { sets: on('pull-up', [set(25, 8), set(25, 8)]) }
    const less = { sets: on('pull-up', [set(20, 6), set(20, 6)]) }
    const assisted = () => true

    expect(exercisesProgressed(less, more, assisted).progressed).toBe(1)
    expect(exercisesProgressed(more, less, assisted).progressed).toBe(0)
  })

  it('more reps at the same load counts; equal or less does not; new exercises are left out', () => {
    const before = {
      sets: [...on('squat', [set(100, 5), set(100, 5)]), ...on('row', [set(50, 10)])],
    }
    const after = {
      sets: [
        ...on('squat', [set(100, 6), set(100, 5)]),
        ...on('row', [set(50, 9)]),
        ...on('curl', [set(15, 12)]),
      ],
    }

    expect(exercisesProgressed(after, before)).toEqual({ progressed: 1, total: 2 })
  })
})
