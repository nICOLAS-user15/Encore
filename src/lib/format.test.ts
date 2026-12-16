import { describe, expect, it } from 'vitest'
import {
  formatDecimal,
  formatReference,
  formatSet,
  formatSetsSummary,
  formatTarget,
  formatVolume,
} from './format'

describe('formatting by language', () => {
  it('Portuguese uses a decimal comma; English uses a point', () => {
    expect(formatDecimal(12.5, 'pt')).toBe('12,5')
    expect(formatDecimal(12.5, 'en')).toBe('12.5')
  })

  it('the volume thousands separator follows the language', () => {
    expect(formatVolume(12340.6, 'pt')).toBe('12.341 kg')
    expect(formatVolume(12340.6, 'en')).toBe('12,341 kg')
  })

  it('summarizes sets with the same load on a single line', () => {
    const sets = [
      { weightKg: 27.5, reps: 8 },
      { weightKg: 27.5, reps: 7 },
    ]
    expect(formatSetsSummary(sets, 'pt')).toBe('27,5 kg × 8, 7')
    expect(formatSetsSummary(sets, 'en')).toBe('27.5 kg × 8, 7')
  })

  it('a reference without reps shows only the load', () => {
    expect(formatReference(15, null)).toBe('15 kg')
    expect(formatReference(25, 8)).toBe('25 kg × 8')
  })
})

describe('timed exercises (the reps field holds seconds)', () => {
  const timed = { measure: 'time', loadType: 'bodyweight' } as const

  it('a set without load is just its time; added load comes before it', () => {
    expect(formatSet(0, 45, 'pt', timed)).toBe('45 s')
    expect(formatSet(12.5, 45, 'pt', timed)).toBe('12,5 kg × 45 s')
    // The same numbers in an exercise counted in reps.
    expect(formatSet(0, 45, 'pt')).toBe('0 kg × 45')
  })

  it('targets and summaries say the unit once', () => {
    expect(formatTarget(3, 30, 60, timed)).toBe('3 × 30–60 s')
    const sets = [
      { weightKg: 0, reps: 45 },
      { weightKg: 0, reps: 40 },
    ]
    expect(formatSetsSummary(sets, 'pt', timed)).toBe('45, 40 s')
    expect(formatSetsSummary([...sets, { weightKg: 5, reps: 30 }], 'pt', timed)).toBe(
      '45 s · 40 s · 5 kg × 30 s',
    )
  })
})

describe('assisted exercises (the load is help)', () => {
  it('the help reads as what it takes away; without help there is no sign', () => {
    const assisted = { measure: 'reps', loadType: 'assisted' } as const
    expect(formatSet(20, 8, 'pt', assisted)).toBe('−20 kg × 8')
    expect(formatSet(0, 8, 'pt', assisted)).toBe('0 kg × 8')
    expect(formatReference(12.5, null, 'pt', assisted)).toBe('−12,5 kg')
    expect(formatSetsSummary([{ weightKg: 20, reps: 8 }], 'pt', assisted)).toBe(
      '−20 kg × 8',
    )
  })
})
