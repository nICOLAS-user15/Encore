import { describe, expect, it } from 'vitest'
import { suggestAssistance } from './progression'

const range = { min: 8, max: 10 }
/** A session of [kg of help, reps]. */
const session = (...sets: Array<[number, number]>) =>
  sets.map(([weightKg, reps]) => ({ type: 'normal' as const, weightKg, reps }))

describe('suggestAssistance (the load is help: less is harder)', () => {
  it('the top of the range on every set takes one step of help away', () => {
    const last = session([20, 10], [20, 10], [20, 10])
    expect(suggestAssistance([last], range, 5, 3)).toEqual({
      kind: 'increase',
      weightKg: 15,
      reps: 8,
    })
  })

  it('otherwise one more rep with the same help', () => {
    const last = session([20, 9], [20, 8], [20, 8])
    expect(suggestAssistance([last], range, 5, 3)).toEqual({
      kind: 'reps',
      weightKg: 20,
      reps: 9,
    })
  })

  it('the help never goes under zero, and without help the reps have no ceiling', () => {
    expect(suggestAssistance([session([3, 10])], range, 5)).toMatchObject({ weightKg: 0 })
    expect(suggestAssistance([session([0, 12])], range, 5)).toEqual({
      kind: 'reps',
      weightKg: 0,
      reps: 13,
    })
  })

  it('two sessions under the range give one step of help back', () => {
    const missed = session([15, 6], [15, 5])
    expect(suggestAssistance([missed, missed], range, 5, 2)).toEqual({
      kind: 'decrease',
      weightKg: 20,
      reps: 8,
    })
  })

  it('an easier session does not ask to go back (no "resume")', () => {
    const suggestion = suggestAssistance(
      [session([10, 8], [10, 8]), session([20, 8], [20, 8])],
      range,
      5,
      2,
    )
    expect(suggestion).toMatchObject({ kind: 'reps', weightKg: 20 })
  })

  it('a hard set with easier back-offs, done twice, is the plan', () => {
    const planned = session([10, 10], [20, 10], [20, 10])
    expect(suggestAssistance([planned, planned], range, 5, 3)).toMatchObject({
      kind: 'increase',
      weightKg: 5,
    })
  })
})
