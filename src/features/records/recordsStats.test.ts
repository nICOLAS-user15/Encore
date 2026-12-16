import { describe, expect, it } from 'vitest'
import { traitsOf } from '../../db/exerciseTraits'
import type { SetEntry } from '../../db/types'
import { bestOf, recordKind, recordSetIds } from './recordsStats'

const barbell = traitsOf(undefined)
const pullUp = { measure: 'reps', loadType: 'bodyweight' } as const
const assisted = { measure: 'reps', loadType: 'assisted' } as const
const plank = { measure: 'time', loadType: 'bodyweight' } as const

let nextId = 0
function set(
  weightKg: number,
  reps: number,
  overrides: Partial<Pick<SetEntry, 'type' | 'completedAt'>> = {},
) {
  nextId++
  return {
    id: `set-${nextId}`,
    type: 'normal' as const,
    completedAt: 1,
    weightKg,
    reps,
    ...overrides,
  }
}

describe('bestOf', () => {
  it('takes the heaviest load and the highest estimated 1RM, even from different sets', () => {
    // 105 x 1 is the heaviest load; 100 x 5 has the best 1RM (116.7).
    expect(bestOf([set(100, 5), set(105, 1)], barbell)).toMatchObject({
      level: 105,
      oneRepMax: 116.7,
    })
  })

  it('ignores warm-up, pending and empty (0 kg) sets', () => {
    expect(
      bestOf(
        [set(200, 5, { type: 'warmup' }), set(200, 5, { completedAt: null }), set(0, 12)],
        barbell,
      ),
    ).toBeNull()
  })
})

describe('recordKind', () => {
  const previous = bestOf([set(100, 5)], barbell)

  it('a heavier load is a weight record', () => {
    expect(recordKind(set(102.5, 1), previous, barbell)).toBe('weight')
  })

  it('same load with more reps beats the estimated 1RM', () => {
    expect(recordKind(set(100, 6), previous, barbell)).toBe('oneRepMax')
  })

  it('a tie is not a record', () => {
    expect(recordKind(set(100, 5), previous, barbell)).toBeNull()
  })

  it('the first time an exercise is done is not a record', () => {
    expect(recordKind(set(100, 5), null, barbell)).toBeNull()
  })

  it('warm-up never counts', () => {
    expect(recordKind(set(150, 5, { type: 'warmup' }), previous, barbell)).toBeNull()
  })
})

describe('recordSetIds', () => {
  it('compares each set with everything before it, inside the workout too', () => {
    const first = set(105, 5) // beats 100: record
    const equal = set(105, 5) // ties the set above: not a record
    const better = set(105, 6) // beats the set above: record
    const ids = recordSetIds(
      [first, equal, better],
      bestOf([set(100, 5)], barbell),
      barbell,
    )

    expect([...ids]).toEqual([first.id, better.id])
  })

  it('the first session ever has no records', () => {
    expect(recordSetIds([set(60, 10), set(80, 8)], null, barbell).size).toBe(0)
  })
})

describe('records where there is no honest 1RM', () => {
  it('sets above 12 reps: more reps at a load done before, never a light set', () => {
    const previous = bestOf([set(100, 5), set(10, 15)], barbell)

    expect(recordKind(set(10, 16), previous, barbell)).toBe('reps')
    expect(recordKind(set(10, 15), previous, barbell)).toBeNull()
    // Never done at this load: a light set, not a record.
    expect(recordKind(set(20, 16), previous, barbell)).toBeNull()
    // 10 reps after 15 at the same load: the first set with a 1RM is not a record.
    expect(recordKind(set(10, 12), bestOf([set(10, 15)], barbell), barbell)).toBeNull()
  })

  it('bodyweight: more reps, or more added load', () => {
    const previous = bestOf([set(0, 8), set(5, 5)], pullUp)

    expect(previous?.oneRepMax).toBe(0)
    expect(recordKind(set(0, 9), previous, pullUp)).toBe('reps')
    expect(recordKind(set(0, 8), previous, pullUp)).toBeNull()
    expect(recordKind(set(5, 6), previous, pullUp)).toBe('reps')
    expect(recordKind(set(7.5, 3), previous, pullUp)).toBe('weight')
  })

  it('assisted: less help, or more reps with the same help', () => {
    const previous = bestOf([set(30, 10), set(20, 6)], assisted)

    expect(recordKind(set(15, 4), previous, assisted)).toBe('weight')
    expect(recordKind(set(20, 7), previous, assisted)).toBe('reps')
    expect(recordKind(set(30, 11), previous, assisted)).toBe('reps')
    // More help than ever is not a heavier load.
    expect(recordKind(set(40, 12), previous, assisted)).toBeNull()
  })

  it('timed: longer at the same load', () => {
    const previous = bestOf([set(0, 60)], plank)

    expect(recordKind(set(0, 65), previous, plank)).toBe('reps')
    expect(recordKind(set(0, 60), previous, plank)).toBeNull()
    expect(recordKind(set(10, 30), previous, plank)).toBe('weight')
  })
})
