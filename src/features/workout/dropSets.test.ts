import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { ExerciseTraits } from '../../db/types'
import { MAX_LOAD_KG, MAX_REPS } from '../../lib/limits'
import { canDrop, cleanDrops, dropsText, MAX_DROPS, nextDrop } from './dropSets'
import { suggestNextLoad } from './progression'

const barbell = traitsOf(undefined)
const traits = (changes: Partial<ExerciseTraits>): ExerciseTraits => ({
  ...barbell,
  ...changes,
})

describe('canDrop', () => {
  it('a working set with a load that can go down', () => {
    expect(canDrop({ type: 'normal' }, barbell)).toBe(true)
    expect(canDrop({ type: 'encore' }, barbell)).toBe(true)
    expect(canDrop({ type: 'normal' }, traits({ loadType: 'bodyweight' }))).toBe(true)
  })

  it('never a warm-up, a timed set or an assisted exercise', () => {
    expect(canDrop({ type: 'warmup' }, barbell)).toBe(false)
    expect(canDrop({ type: 'normal' }, traits({ measure: 'time' }))).toBe(false)
    expect(
      canDrop({ type: 'normal' }, traits({ loadType: 'assisted', bodyweightShare: 1 })),
    ).toBe(false)
  })
})

describe('nextDrop', () => {
  it('starts 20% lighter, rounded down to the equipment step, with the same reps', () => {
    expect(nextDrop({ weightKg: 60, reps: 10 }, 2.5)).toEqual({
      weightKg: 47.5,
      reps: 10,
    })
    expect(nextDrop({ weightKg: 25, reps: 8 }, 2.5)).toEqual({ weightKg: 20, reps: 8 })
    expect(nextDrop({ weightKg: 22, reps: 12 }, 5)).toEqual({ weightKg: 15, reps: 12 })
    expect(nextDrop({ weightKg: 16, reps: 12 }, 2)).toEqual({ weightKg: 12, reps: 12 })
  })

  it('a light load goes to zero, never below', () => {
    expect(nextDrop({ weightKg: 2.5, reps: 8 }, 2.5)).toEqual({ weightKg: 0, reps: 8 })
    expect(nextDrop({ weightKg: 0, reps: 8 }, 2.5)).toEqual({ weightKg: 0, reps: 8 })
  })

  it('a step of zero (never saved, but possible in old settings) still rounds', () => {
    expect(nextDrop({ weightKg: 50, reps: 8 }, 0).weightKg).toBe(40)
  })
})

describe('cleanDrops', () => {
  it('no drops = no list', () => {
    expect(cleanDrops(undefined)).toBeUndefined()
    expect(cleanDrops([])).toBeUndefined()
  })

  it('keeps the values within the limits and at most MAX_DROPS', () => {
    const many = Array.from({ length: MAX_DROPS + 2 }, (_, index) => ({
      weightKg: 50 - index,
      reps: 8,
    }))
    expect(cleanDrops(many)).toHaveLength(MAX_DROPS)
    expect(cleanDrops([{ weightKg: 5000, reps: 8.4 }])).toEqual([
      { weightKg: MAX_LOAD_KG, reps: 8 },
    ])
    expect(cleanDrops([{ weightKg: -1, reps: 5000 }])).toEqual([
      { weightKg: 0, reps: MAX_REPS },
    ])
  })
})

describe('dropsText', () => {
  it('joins the drops in the screen format', () => {
    const format = (weightKg: number, reps: number) => `${weightKg} kg × ${reps}`
    const drops = [
      { weightKg: 45, reps: 8 },
      { weightKg: 30, reps: 8 },
    ]
    expect(dropsText(drops, format)).toBe('45 kg × 8 · 30 kg × 8')
    expect(dropsText(drops, format, ' + ')).toBe('45 kg × 8 + 30 kg × 8')
    expect(dropsText([], format)).toBe('')
  })
})

describe('drops and the load suggestion', () => {
  it('the suggestion reads the main numbers only: drops never add reps', () => {
    const plain = [
      { type: 'normal' as const, weightKg: 60, reps: 8 },
      { type: 'normal' as const, weightKg: 60, reps: 8 },
    ]
    const withDrops = plain.map((set) => ({
      ...set,
      drops: [{ weightKg: 45, reps: 12 }],
    }))
    const range = { min: 8, max: 10 }
    expect(suggestNextLoad(withDrops, range, 2.5, 2)).toEqual(
      suggestNextLoad(plain, range, 2.5, 2),
    )
  })
})
