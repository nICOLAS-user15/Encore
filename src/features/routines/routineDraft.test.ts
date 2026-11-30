import { describe, expect, it } from 'vitest'
import { updateDraftItem, withValidRange, type DraftItem } from './routineDraft'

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
