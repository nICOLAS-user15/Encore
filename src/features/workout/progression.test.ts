import { describe, expect, it } from 'vitest'
import type { SetType } from '../../db/types'
import {
  isPlanApplied,
  isSuggestionSurpassed,
  pendingPlannedSets,
  planSuggestion,
  suggestLoad,
  suggestNextLoad,
} from './progression'

/** Short set: [load, reps] ("normal" type unless another is given). */
function sets(...values: Array<[number, number, SetType?]>) {
  return values.map(([weightKg, reps, type = 'normal']) => ({ weightKg, reps, type }))
}

const RANGE_6_10 = { min: 6, max: 10 }

describe('suggestNextLoad (double progression)', () => {
  // Case table: each row is a real gym scenario.
  it.each([
    {
      cenario: 'todas no topo da faixa: sobe a carga e volta ao mínimo',
      last: sets([25, 10], [25, 10], [25, 10]),
      step: 2.5,
      expected: { kind: 'increase', weightKg: 27.5, reps: 6 },
    },
    {
      cenario: 'acima do topo também conta como topo',
      last: sets([25, 12], [25, 11]),
      step: 2.5,
      expected: { kind: 'increase', weightKg: 27.5, reps: 6 },
    },
    {
      cenario: 'uma série abaixo do topo: mesma carga, +1 rep na pior série',
      last: sets([25, 10], [25, 9], [25, 8]),
      step: 2.5,
      expected: { kind: 'reps', weightKg: 25, reps: 9 },
    },
    {
      cenario: 'a meta de reps nunca passa do topo da faixa',
      last: sets([25, 10], [25, 9]),
      step: 2.5,
      expected: { kind: 'reps', weightKg: 25, reps: 10 },
    },
    {
      cenario: 'usa o salto do equipamento (máquina de 5 em 5)',
      last: sets([40, 10], [40, 10]),
      step: 5,
      expected: { kind: 'increase', weightKg: 45, reps: 6 },
    },
    {
      cenario: 'séries de recuo mais leves não atrapalham',
      last: sets([30, 10], [30, 10], [20, 6]),
      step: 2.5,
      expected: { kind: 'increase', weightKg: 32.5, reps: 6 },
    },
    {
      cenario: 'série "encore" (extra) não conta',
      last: sets([25, 10], [25, 10], [25, 4, 'encore']),
      step: 2.5,
      expected: { kind: 'increase', weightKg: 27.5, reps: 6 },
    },
    {
      cenario: 'peso corporal: só repetições, mesmo passando da faixa',
      last: sets([0, 10], [0, 11]),
      step: null,
      expected: { kind: 'reps', weightKg: 0, reps: 11 },
    },
    {
      cenario: 'soma sem lixo de ponto flutuante (22,5 + 2,5 = 25)',
      last: sets([22.5, 10]),
      step: 2.5,
      expected: { kind: 'increase', weightKg: 25, reps: 6 },
    },
  ])('$cenario', ({ last, step, expected }) => {
    expect(suggestNextLoad(last, RANGE_6_10, step)).toEqual(expected)
  })

  it('with no planned sets from last time, suggests nothing', () => {
    expect(suggestNextLoad([], RANGE_6_10, 2.5)).toBeNull()
    expect(suggestNextLoad(sets([25, 8, 'encore']), RANGE_6_10, 2.5)).toBeNull()
  })
})

describe('pending sets and "already applied"', () => {
  const today = [
    { type: 'warmup' as const, weightKg: 12.5, reps: 8, completedAt: null },
    { type: 'normal' as const, weightKg: 25, reps: 8, completedAt: 1 },
    { type: 'normal' as const, weightKg: 27.5, reps: 6, completedAt: null },
    { type: 'normal' as const, weightKg: 27.5, reps: 6, completedAt: null },
  ]

  it('"Aplicar" only changes the planned sets still pending', () => {
    expect(pendingPlannedSets(today)).toHaveLength(2)
  })

  it('a suggestion lighter than a set already completed today is surpassed', () => {
    // 25 kg was completed today.
    expect(isSuggestionSurpassed(today, { weightKg: 22.5 })).toBe(true)
    expect(isSuggestionSurpassed(today, { weightKg: 25 })).toBe(false)
    expect(isSuggestionSurpassed(today, { weightKg: 27.5 })).toBe(false)
  })

  it('pending, warm-up and extra sets never surpass a suggestion', () => {
    const heavyButNotCounted = [
      { type: 'warmup' as const, weightKg: 60, reps: 5, completedAt: 1 },
      { type: 'encore' as const, weightKg: 60, reps: 5, completedAt: 2 },
      { type: 'normal' as const, weightKg: 60, reps: 5, completedAt: null },
    ]
    expect(isSuggestionSurpassed(heavyButNotCounted, { weightKg: 50 })).toBe(false)
  })
})

const RANGE_8_12 = { min: 8, max: 12 }

describe('suggestNextLoad: what one session can tell', () => {
  it('a session cut short (fewer sets at the load than planned) does not raise the load', () => {
    expect(suggestNextLoad(sets([60, 12]), RANGE_8_12, 2.5, 3)).toEqual({
      kind: 'reps',
      weightKg: 60,
      reps: 12,
    })
  })

  it('a set where the load had to drop is not "all sets at the top"', () => {
    expect(
      suggestNextLoad(sets([60, 12], [60, 12], [57.5, 12]), RANGE_8_12, 2.5, 3),
    ).toMatchObject({ kind: 'reps', weightKg: 60 })
    expect(
      suggestNextLoad(sets([60, 12], [60, 12], [60, 12]), RANGE_8_12, 2.5, 3),
    ).toEqual({
      kind: 'increase',
      weightKg: 62.5,
      reps: 8,
    })
  })

  it('bodyweight with added load progresses like any load (2.5 kg steps)', () => {
    expect(suggestNextLoad(sets([10, 10], [10, 10]), RANGE_6_10, null, 2)).toEqual({
      kind: 'increase',
      weightKg: 12.5,
      reps: 6,
    })
    // ...and with no added load, reps only, as before.
    expect(suggestNextLoad(sets([0, 14]), RANGE_6_10, null)).toMatchObject({ reps: 15 })
  })
})

describe('suggestLoad: what the last sessions tell', () => {
  it('two sessions in a row under the range lower the load one step', () => {
    const twice = [sets([60, 6], [60, 6], [60, 5]), sets([60, 7], [60, 6], [60, 6])]
    expect(suggestLoad(twice, RANGE_8_12, 2.5, 3)).toEqual({
      kind: 'decrease',
      weightKg: 57.5,
      reps: 8,
    })
    // One bad day alone does not: +1 rep at the same load.
    expect(
      suggestLoad([sets([60, 9], [60, 9], [60, 9]), twice[0]], RANGE_8_12, 2.5, 3),
    ).toMatchObject({ kind: 'reps', weightKg: 60 })
  })

  it('right after a deload, back to the load from before it', () => {
    const sessions = [
      sets([100, 8], [100, 8]),
      sets([100, 8], [100, 7]),
      sets([90, 8], [90, 8]),
    ]

    expect(suggestLoad(sessions, RANGE_6_10, 2.5, 2)).toEqual({
      kind: 'resume',
      weightKg: 100,
      reps: 7,
    })
  })

  it('otherwise it is double progression on the last session', () => {
    expect(suggestLoad([sets([25, 10], [25, 10])], RANGE_6_10, 2.5, 2)).toMatchObject({
      kind: 'increase',
      weightKg: 27.5,
    })
    expect(suggestLoad([], RANGE_6_10, 2.5)).toBeNull()
  })
})

describe('suggestLoad: advice that does not undo itself', () => {
  const three = (weightKg: number, reps: number) =>
    sets([weightKg, reps], [weightKg, reps], [weightKg, reps])

  it('after lowering one step as advised, it does not ask to go back up', () => {
    // 40 kg missed the range twice -> "decrease" to 37.5 (a 6% drop: more than a deload's 5%).
    const missed = [three(40, 5), three(40, 5)]
    expect(suggestLoad(missed, RANGE_6_10, 2.5, 3)).toMatchObject({
      kind: 'decrease',
      weightKg: 37.5,
    })

    expect(suggestLoad([...missed, three(37.5, 8)], RANGE_6_10, 2.5, 3)).toEqual({
      kind: 'reps',
      weightKg: 37.5,
      reps: 9,
    })
  })

  it("a lighter load kept for a second session is the lifter's choice, not a deload", () => {
    const sessions = [three(40, 8), three(35, 8), three(35, 9)]

    expect(suggestLoad(sessions, RANGE_6_10, 2.5, 3)).toEqual({
      kind: 'reps',
      weightKg: 35,
      reps: 10,
    })
  })

  it('a tired last set does not lower the load while the first sets are in the range', () => {
    const improving = [
      sets([100, 8], [100, 7], [100, 5]),
      sets([100, 9], [100, 8], [100, 5]),
    ]

    expect(suggestLoad(improving, RANGE_6_10, 2.5, 3)).toMatchObject({
      kind: 'reps',
      weightKg: 100,
    })
  })
})

describe('suggestLoad: a top set with back-off sets', () => {
  const topAndBackOffs = (reps: number) => sets([100, reps], [90, 8], [90, 8])

  it('the same shape twice is the plan: the top set at the top of the range raises the load', () => {
    expect(
      suggestLoad([topAndBackOffs(9), topAndBackOffs(10)], RANGE_6_10, 2.5, 3),
    ).toEqual({ kind: 'increase', weightKg: 102.5, reps: 6 })
    // Not there yet: +1 rep on the top set.
    expect(
      suggestLoad([topAndBackOffs(8), topAndBackOffs(9)], RANGE_6_10, 2.5, 3),
    ).toEqual({ kind: 'reps', weightKg: 100, reps: 10 })
  })

  it('a load that had to drop mid-session (last time all sets were at the top) does not', () => {
    const sessions = [sets([100, 9], [100, 9], [100, 9]), topAndBackOffs(10)]

    expect(suggestLoad(sessions, RANGE_6_10, 2.5, 3)).toMatchObject({
      kind: 'reps',
      weightKg: 100,
    })
  })

  it('two sessions cut short are still cut short', () => {
    const sessions = [sets([100, 10]), sets([100, 10])]

    expect(suggestLoad(sessions, RANGE_6_10, 2.5, 3)).toMatchObject({
      kind: 'reps',
      weightKg: 100,
    })
  })
})

describe('"Aplicar" set by set', () => {
  /** Today's planned sets, all pending, with ids s0, s1... */
  function today(...values: Array<[number, number]>) {
    return values.map(([weightKg, reps], index) => ({
      id: `s${index}`,
      type: 'normal' as const,
      weightKg,
      reps,
      completedAt: null,
    }))
  }

  it('"+1 rep" is on each set\'s own reps, capped at the top of the range', () => {
    const plan = planSuggestion(
      today([60, 12], [60, 10], [60, 8]),
      sets([60, 12], [60, 10], [60, 8]),
      { kind: 'reps', weightKg: 60, reps: 9 },
      12,
    )

    expect(plan.map((values) => values.reps)).toEqual([12, 11, 9])
  })

  it('back-off sets keep their load; the top set gets the suggestion', () => {
    const plan = planSuggestion(
      today([100, 6], [90, 8], [90, 8]),
      sets([100, 6], [90, 8], [90, 8]),
      { kind: 'reps', weightKg: 100, reps: 7 },
      8,
    )

    expect(plan.map((values) => [values.weightKg, values.reps])).toEqual([
      [100, 7],
      [90, 8],
      [90, 8],
    ])
  })

  it('a load change goes to the top sets; completed sets are never in the plan', () => {
    const sets3 = today([25, 10], [25, 10], [25, 10])
    sets3[0] = { ...sets3[0], completedAt: 1 as never }
    const plan = planSuggestion(
      sets3,
      sets([25, 10], [25, 10], [25, 10]),
      {
        kind: 'increase',
        weightKg: 27.5,
        reps: 6,
      },
      10,
    )

    expect(plan).toEqual([
      { id: 's1', weightKg: 27.5, reps: 6 },
      { id: 's2', weightKg: 27.5, reps: 6 },
    ])
    expect(isPlanApplied(sets3, plan)).toBe(false)
    expect(
      isPlanApplied(
        sets3.map((set) => (set.id === 's0' ? set : { ...set, weightKg: 27.5, reps: 6 })),
        plan,
      ),
    ).toBe(true)
  })
})

describe('reps in reserve speed up the suggestion', () => {
  /** Sets at [load, reps, rir]; `null` = RIR not logged. */
  function withRir(...values: Array<[number, number, number | null]>) {
    return values.map(([weightKg, reps, rir]) => ({
      weightKg,
      reps,
      rir,
      type: 'normal' as const,
    }))
  }

  it('the top of the range with 3+ to spare on every set: two steps up', () => {
    const last = withRir([60, 10, 3], [60, 10, 3], [60, 10, 3])

    expect(suggestNextLoad(last, RANGE_6_10, 2.5, 3)).toEqual({
      kind: 'increase',
      weightKg: 65,
      reps: 6,
      easy: true,
    })
  })

  it('one step only when two would pass 10% of the load, or one set had less to spare', () => {
    // 2 × 2.5 = 5 kg on 40 kg is 12.5%: too much.
    expect(
      suggestNextLoad(withRir([40, 10, 3], [40, 10, 3]), RANGE_6_10, 2.5, 2),
    ).toEqual({ kind: 'increase', weightKg: 42.5, reps: 6 })
    expect(
      suggestNextLoad(withRir([60, 10, 3], [60, 10, 2]), RANGE_6_10, 2.5, 2),
    ).toEqual({ kind: 'increase', weightKg: 62.5, reps: 6 })
  })

  it('inside the range with 2+ to spare: two reps, never past the top', () => {
    expect(suggestNextLoad(withRir([60, 7, 2], [60, 8, 3]), RANGE_6_10, 2.5, 2)).toEqual({
      kind: 'reps',
      weightKg: 60,
      reps: 9,
      easy: true,
    })
    // 9 + 2 would pass 10: a plain +1, with no "easy".
    expect(suggestNextLoad(withRir([60, 9, 2], [60, 9, 2]), RANGE_6_10, 2.5, 2)).toEqual({
      kind: 'reps',
      weightKg: 60,
      reps: 10,
    })
  })

  it('a set without RIR, or a set to failure, changes nothing', () => {
    expect(
      suggestNextLoad(withRir([60, 10, 3], [60, 10, null]), RANGE_6_10, 2.5, 2),
    ).toEqual({ kind: 'increase', weightKg: 62.5, reps: 6 })
    expect(suggestNextLoad(withRir([60, 7, 0], [60, 8, 0]), RANGE_6_10, 2.5, 2)).toEqual({
      kind: 'reps',
      weightKg: 60,
      reps: 8,
    })
  })

  it('only the sets at the top load count (a back-off set with nothing left does not)', () => {
    const last = withRir([100, 10, 3], [90, 10, 0])
    expect(suggestNextLoad(last, RANGE_6_10, 2.5, 1)?.easy).toBe(true)
  })

  it('bodyweight with no load: two reps whenever it was easy', () => {
    expect(suggestNextLoad(withRir([0, 12, 2], [0, 12, 3]), RANGE_6_10, null, 2)).toEqual(
      {
        kind: 'reps',
        weightKg: 0,
        reps: 14,
        easy: true,
      },
    )
  })

  it('suggestLoad passes it on, and "Aplicar" then adds two reps to each set', () => {
    const last = withRir([60, 7, 2], [60, 8, 2])
    const suggestion = suggestLoad([last], RANGE_6_10, 2.5, 2)
    expect(suggestion).toMatchObject({ kind: 'reps', reps: 9, easy: true })

    const today = [
      { id: 'a', weightKg: 60, reps: 7, type: 'normal' as const, completedAt: null },
      { id: 'b', weightKg: 60, reps: 8, type: 'normal' as const, completedAt: null },
    ]
    expect(planSuggestion(today, last, suggestion!, 10, 2)).toEqual([
      { id: 'a', weightKg: 60, reps: 9 },
      { id: 'b', weightKg: 60, reps: 10 },
    ])
  })
})
