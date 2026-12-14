import { describe, expect, it } from 'vitest'
import { MAX_LOAD_KG, MAX_REPS, clampLoadKg, clampReps } from './limits'

describe('limits', () => {
  it('keeps a load between 0 and the maximum, fractions included', () => {
    expect(clampLoadKg(62.5)).toBe(62.5)
    expect(clampLoadKg(-5)).toBe(0)
    expect(clampLoadKg(8000)).toBe(MAX_LOAD_KG)
  })

  it('keeps reps whole, between 0 and the maximum', () => {
    expect(clampReps(8)).toBe(8)
    expect(clampReps(8.4)).toBe(8)
    expect(clampReps(-1)).toBe(0)
    expect(clampReps(1200)).toBe(MAX_REPS)
  })

  it('never lets NaN or Infinity through', () => {
    expect(clampLoadKg(Number.NaN)).toBe(0)
    expect(clampReps(Number.POSITIVE_INFINITY)).toBe(0)
  })
})
