import { describe, expect, it } from 'vitest'
import type { RoutineExercise, SetEntry, SetType } from '../../db/types'
import {
  goesStraightOn,
  linkedRuns,
  nextSetInView,
  restExerciseId,
  workoutBlocks,
} from './supersets'
import {
  groupSetsByExercise,
  nextPendingSetId,
  setsInDoingOrder,
  type ExerciseGroup,
} from './workoutStats'

/** A set named like "a2" (exercise a, 2nd set); "aw1" is a warm-up of a. */
function makeSet(id: string, position: number, completedAt: number | null = null) {
  const type: SetType = id[1] === 'w' ? 'warmup' : 'normal'
  return {
    id,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    workoutId: 'w',
    exerciseId: id[0],
    position,
    weightKg: 20,
    reps: 10,
    type,
    completedAt,
  } satisfies SetEntry
}

function groupsOf(ids: string[], done: Record<string, number> = {}): ExerciseGroup[] {
  return groupSetsByExercise(
    ids.map((id, position) => makeSet(id, position, done[id] ?? null)),
  )
}

function item(exerciseId: string, supersetWithNext?: boolean): RoutineExercise {
  return {
    id: `item-${exerciseId}`,
    createdAt: 0,
    updatedAt: 0,
    deletedAt: null,
    routineId: 'r',
    exerciseId,
    position: 0,
    targetSets: 3,
    targetRepsMin: 8,
    targetRepsMax: 12,
    referenceWeightKg: null,
    referenceReps: null,
    notes: '',
    restSeconds: null,
    ...(supersetWithNext === undefined ? {} : { supersetWithNext }),
  }
}

const ids = (sets: SetEntry[]) => sets.map((set) => set.id)
const exercisesOf = (blocks: ExerciseGroup[][]) =>
  blocks.map((block) => block.map((group) => group.exerciseId))

describe('linkedRuns', () => {
  const linked = (items: string[], links: string[]) =>
    linkedRuns(items, (item) => links.includes(item))

  it('keeps unlinked items alone', () => {
    expect(linked(['a', 'b', 'c'], [])).toEqual([['a'], ['b'], ['c']])
  })

  it('joins an item with the next one, and chains a giant set', () => {
    expect(linked(['a', 'b', 'c', 'd'], ['b'])).toEqual([['a'], ['b', 'c'], ['d']])
    expect(linked(['a', 'b', 'c', 'd'], ['a', 'b', 'c'])).toEqual([['a', 'b', 'c', 'd']])
  })

  it('ignores a link on the last item', () => {
    expect(linked(['a', 'b'], ['b'])).toEqual([['a'], ['b']])
  })
})

describe('workoutBlocks', () => {
  const routine = [item('a', true), item('b'), item('c')]

  it('puts the linked exercises of the routine together', () => {
    const groups = groupsOf(['a1', 'b1', 'c1'])
    expect(exercisesOf(workoutBlocks(groups, routine, {}))).toEqual([['a', 'b'], ['c']])
  })

  it('a free workout or an unlinked routine has every exercise alone', () => {
    const groups = groupsOf(['a1', 'b1'])
    expect(exercisesOf(workoutBlocks(groups, [], {}))).toEqual([['a'], ['b']])
    expect(exercisesOf(workoutBlocks(groups, [item('a'), item('b')], {}))).toEqual([
      ['a'],
      ['b'],
    ])
  })

  it('leaves the pair apart when its partner is not next to it today', () => {
    // b was removed from today's workout: a is now next to c, which is not its partner.
    expect(exercisesOf(workoutBlocks(groupsOf(['a1', 'c1']), routine, {}))).toEqual([
      ['a'],
      ['c'],
    ])
  })

  it('an exercise swapped in for the day keeps its place in the superset', () => {
    // x replaced b today ("the cable is taken").
    const groups = groupsOf(['a1', 'x1', 'c1'])
    expect(exercisesOf(workoutBlocks(groups, routine, { swaps: { x: 'b' } }))).toEqual([
      ['a', 'x'],
      ['c'],
    ])
  })
})

describe('doing order in a superset', () => {
  // a: one warm-up and 3 sets; b: 2 sets; c alone.
  const sets = ['aw1', 'a1', 'a2', 'a3', 'b1', 'b2', 'c1']
  const routine = [item('a', true), item('b'), item('c')]
  const blocksFor = (done: Record<string, number> = {}) =>
    workoutBlocks(groupsOf(sets, done), routine, {})

  it('does the warm-ups first, then alternates the sets, and the longer one finishes alone', () => {
    expect(ids(setsInDoingOrder(blocksFor()))).toEqual([
      'aw1',
      'a1',
      'b1',
      'a2',
      'b2',
      'a3',
      'c1',
    ])
  })

  it('the next set goes to the other exercise of the superset', () => {
    expect(nextPendingSetId(setsInDoingOrder(blocksFor({ aw1: 1, a1: 2 })))).toBe('b1')
    expect(nextPendingSetId(setsInDoingOrder(blocksFor({ aw1: 1, a1: 2, b1: 3 })))).toBe(
      'a2',
    )
  })

  it('goes straight on inside a round and rests at its end', () => {
    const blocks = blocksFor({ aw1: 1 })
    const set = (id: string) => makeSet(id, 0)
    expect(goesStraightOn(set('a1'), blocks)).toBe(true)
    expect(goesStraightOn(set('b1'), blocks)).toBe(false)
    // The last round has only a: nothing of b follows it.
    expect(goesStraightOn(set('a3'), blocks)).toBe(false)
    // A warm-up never starts the round.
    expect(goesStraightOn(set('aw1'), blocks)).toBe(false)
    // Alone: as before.
    expect(goesStraightOn(set('c1'), blocks)).toBe(false)
  })

  it('rests when the partner of this round was already done', () => {
    // b1 was done first (the dumbbells were free): a1 ends the round.
    expect(goesStraightOn(makeSet('a1', 1), blocksFor({ b1: 1 }))).toBe(false)
  })

  it('the rest of a round is the last exercise’s', () => {
    const blocks = blocksFor()
    expect(restExerciseId('a', blocks)).toBe('b')
    expect(restExerciseId('b', blocks)).toBe('b')
    expect(restExerciseId('c', blocks)).toBe('c')
  })

  it('brings the partner into view, then the next exercise', () => {
    const blocks = blocksFor()
    expect(nextSetInView(makeSet('a1', 1), blocks)).toMatchObject({
      set: { id: 'b1' },
      sameBlock: true,
    })
    const lastRound = blocksFor({ aw1: 1, a1: 2, b1: 3, a2: 4, b2: 5 })
    expect(nextSetInView(makeSet('a3', 3), lastRound)).toMatchObject({
      set: { id: 'c1' },
      sameBlock: false,
    })
  })
})
