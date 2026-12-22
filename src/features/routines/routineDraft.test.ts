import { describe, expect, it } from 'vitest'
import type { Measure, Routine, RoutineExercise, SetEntry, SetType } from '../../db/types'
import {
  copyDraft,
  draftFromWorkout,
  moveDraftItem,
  newDraftItem,
  removeDraftItem,
  updateDraftItem,
  withValidRange,
  withValidSupersets,
  type DraftItem,
} from './routineDraft'

describe('rep range while typing', () => {
  const item = { key: 'a', targetRepsMin: 8, targetRepsMax: 12 } as DraftItem

  it('a typed bound does not drag the other one; the range is fixed afterwards', () => {
    // Typing "10" in the max passes through "1".
    const [typing] = updateDraftItem([item], 'a', { targetRepsMax: 1 }, false)
    expect(typing).toMatchObject({ targetRepsMin: 8, targetRepsMax: 1 })
    const [typed] = updateDraftItem([typing], 'a', { targetRepsMax: 10 }, false)
    expect(withValidRange(typed)).toMatchObject({ targetRepsMin: 8, targetRepsMax: 10 })

    // Really typing a max below the min: the min comes down to it when the sheet closes.
    expect(withValidRange({ ...item, targetRepsMax: 6 })).toMatchObject({
      targetRepsMin: 6,
      targetRepsMax: 6,
    })
  })

  it('−/+ still keeps the range consistent right away', () => {
    const [stepped] = updateDraftItem([item], 'a', { targetRepsMin: 13 })

    expect(stepped).toMatchObject({ targetRepsMin: 13, targetRepsMax: 13 })
  })
})

describe('a new exercise in the draft', () => {
  it('starts at 3 × 8–12 reps, or 3 × 30–60 seconds when it is timed', () => {
    expect(newDraftItem('squat')).toMatchObject({
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 12,
    })
    expect(newDraftItem('plank', 'time')).toMatchObject({
      targetSets: 3,
      targetRepsMin: 30,
      targetRepsMax: 60,
    })
  })
})

describe('duplicating a routine', () => {
  const routine = {
    id: 'upper-a',
    name: 'Upper A',
    notes: 'Cardio no fim',
    splitId: 'split',
  } as Routine
  const items = [
    {
      id: 'item-1',
      exerciseId: 'bench',
      targetSets: 4,
      targetRepsMin: 6,
      targetRepsMax: 8,
      referenceWeightKg: 60,
      referenceReps: 8,
      notes: 'Pausa no peito',
      restSeconds: 180,
      warmupSets: 2,
    },
  ] as RoutineExercise[]

  it('copies everything under the new name, at the end of the split, with no saved ids', () => {
    const copy = copyDraft({ routine, items }, 'Upper A (cópia)', 3)

    expect(copy).toMatchObject({
      name: 'Upper A (cópia)',
      notes: 'Cardio no fim',
      splitId: 'split',
      position: 3,
    })
    expect(copy.items).toHaveLength(1)
    expect(copy.items[0]).toMatchObject({
      exerciseId: 'bench',
      targetSets: 4,
      targetRepsMin: 6,
      targetRepsMax: 8,
      referenceWeightKg: 60,
      notes: 'Pausa no peito',
      restSeconds: 180,
      warmupSets: 2,
    })
    // Saving creates new items: the original's are never touched.
    expect(copy.items[0].id).toBeUndefined()
    expect(copy.items[0].key).not.toBe('item-1')
  })

  it('cuts a name that would pass the limit', () => {
    expect(copyDraft({ routine, items }, 'x'.repeat(200), 0).name).toHaveLength(80)
  })
})

describe('a routine from a workout', () => {
  let position = 0
  function set(exerciseId: string, reps: number, type: SetType = 'normal'): SetEntry {
    return {
      id: `s${position}`,
      exerciseId,
      reps,
      type,
      position: position++,
    } as SetEntry
  }
  const measureOf = (id: string): Measure => (id === 'plank' ? 'time' : 'reps')

  it('takes the exercises in order, their working sets and the range of reps done', () => {
    const draft = draftFromWorkout(
      [
        set('squat', 5, 'warmup'),
        set('squat', 8),
        set('squat', 6),
        set('squat', 7),
        set('squat', 12, 'encore'),
        set('curl', 10),
        set('curl', 10),
        set('plank', 45),
        set('plank', 45),
      ],
      measureOf,
      'split',
      2,
    )

    expect(draft).toMatchObject({ name: '', splitId: 'split', position: 2 })
    expect(draft.items.map((item) => item.exerciseId)).toEqual(['squat', 'curl', 'plank'])
    // Warm-up and extra left out: 3 sets of 6–8.
    expect(draft.items[0]).toMatchObject({
      targetSets: 3,
      targetRepsMin: 6,
      targetRepsMax: 8,
    })
    // Always the same number: two steps of room (10–12 reps, 45–55 seconds).
    expect(draft.items[1]).toMatchObject({
      targetSets: 2,
      targetRepsMin: 10,
      targetRepsMax: 12,
    })
    expect(draft.items[2]).toMatchObject({
      targetSets: 2,
      targetRepsMin: 45,
      targetRepsMax: 55,
    })
  })

  it('extras count when there is nothing else; warm-ups alone and zeros do not plan anything', () => {
    const draft = draftFromWorkout(
      [
        set('dips', 12, 'encore'),
        set('dips', 9, 'encore'),
        set('row', 5, 'warmup'),
        set('curl', 0),
      ],
      measureOf,
      'split',
      0,
    )

    expect(draft.items.map((item) => item.exerciseId)).toEqual(['dips', 'curl'])
    expect(draft.items[0]).toMatchObject({
      targetSets: 2,
      targetRepsMin: 9,
      targetRepsMax: 12,
    })
    // Nothing logged: the default target.
    expect(draft.items[1]).toMatchObject({
      targetSets: 1,
      targetRepsMin: 8,
      targetRepsMax: 12,
    })
  })

  it('stays inside what the editor accepts', () => {
    const many = Array.from({ length: 25 }, () => set('crunch', 150))
    const [item] = draftFromWorkout(many, measureOf, 'split', 0).items

    expect(item).toMatchObject({ targetSets: 20, targetRepsMin: 100, targetRepsMax: 100 })
  })
})

describe('supersets in the draft', () => {
  const items = ['a', 'b', 'c', 'd'].map((key) => ({
    ...newDraftItem(key),
    key,
    supersetWithNext: key === 'b',
  }))
  const links = (list: DraftItem[]) =>
    list.map((item) => `${item.key}${item.supersetWithNext ? '+' : ''}`)

  it('removing an exercise unlinks the one above it', () => {
    expect(links(removeDraftItem(items, 'c'))).toEqual(['a', 'b', 'd'])
    // Removing the first of the pair leaves its partner alone too.
    expect(links(removeDraftItem(items, 'b'))).toEqual(['a', 'c', 'd'])
  })

  it('moving an item far from the pair leaves the pair alone', () => {
    // d moves up past c: c is no longer under b, so the pair breaks.
    expect(links(moveDraftItem(items, 3, -1))).toEqual(['a', 'b', 'd', 'c'])
    const far = [...items, { ...newDraftItem('e'), key: 'e' }]
    // e and d swap at the end: b+c stays.
    expect(links(moveDraftItem(far, 4, -1))).toEqual(['a', 'b+', 'c', 'e', 'd'])
  })

  it('the last exercise never keeps a link', () => {
    const lastLinked = items.map((item) => ({ ...item, supersetWithNext: true }))
    expect(links(withValidSupersets(lastLinked))).toEqual(['a+', 'b+', 'c+', 'd'])
    expect(withValidSupersets(items)).toBe(items)
  })
})
