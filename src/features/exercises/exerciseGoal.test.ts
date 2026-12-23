import { describe, expect, it } from 'vitest'
import {
  bestOneRepMax,
  goalProgress,
  minGoalKg,
  newGoal,
  projectGoal,
  suggestGoalKg,
} from './exerciseGoal'

const DAY = 86_400_000
const NOW = new Date(2026, 11, 23, 12).getTime()
/** A session `daysAgo` days before NOW with that best 1RM. */
const session = (daysAgo: number, oneRepMax: number) => ({
  date: NOW - daysAgo * DAY,
  oneRepMax,
})

describe('projectGoal', () => {
  it('carries the pace of the last weeks on to the goal', () => {
    // +1 kg a week, 90 kg at the last session (today): 10 kg to go = 10 weeks.
    const sessions = [session(28, 86), session(21, 87), session(14, 88), session(7, 89)]
    const steady = [...sessions, session(0, 90)]

    const projection = projectGoal(steady, 100, NOW)

    expect(projection.kind).toBe('date')
    if (projection.kind === 'date') {
      expect(Math.round((projection.at - NOW) / DAY)).toBe(70)
    }
  })

  it('counts from the last session, not from today', () => {
    // The same pace, but the last session was 3 weeks ago: those weeks are not progress.
    const sessions = [
      session(49, 86),
      session(42, 87),
      session(35, 88),
      session(28, 89),
      session(21, 90),
    ]

    const projection = projectGoal(sessions, 100, NOW)

    expect(projection.kind === 'date' && Math.round((projection.at - NOW) / DAY)).toBe(49)
  })

  it('does not swing with one bad day: the line is fitted to every session', () => {
    const sessions = [
      session(35, 85),
      session(28, 86),
      session(21, 87),
      session(14, 84), // a bad day
      session(7, 89),
      session(0, 90),
    ]

    expect(projectGoal(sessions, 100, NOW).kind).toBe('date')
  })

  it('says so when the 1RM is not rising', () => {
    const stalled = [session(28, 90), session(21, 90), session(14, 89), session(0, 90)]
    expect(projectGoal(stalled, 100, NOW)).toEqual({ kind: 'flat' })

    const falling = [session(28, 92), session(21, 91), session(14, 90), session(0, 89)]
    expect(projectGoal(falling, 100, NOW)).toEqual({ kind: 'flat' })
  })

  it('names no date more than two years away', () => {
    // +0.1 kg a week: 100 kg to go would take decades.
    const crawling = [
      session(28, 90),
      session(21, 90.1),
      session(14, 90.2),
      session(0, 90.4),
    ]

    expect(projectGoal(crawling, 200, NOW)).toEqual({ kind: 'far' })
  })

  it('needs 4 sessions spread over 2 weeks', () => {
    expect(
      projectGoal([session(21, 88), session(14, 89), session(0, 90)], 100, NOW),
    ).toEqual({ kind: 'tooFew' })
    // Four sessions, all in the same week.
    expect(
      projectGoal(
        [session(6, 88), session(4, 89), session(2, 89.5), session(0, 90)],
        100,
        NOW,
      ),
    ).toEqual({ kind: 'tooFew' })
  })

  it('reads only the last 12 weeks, and skips sessions without a 1RM', () => {
    // Great progress a year ago, nothing recent.
    const old = [session(400, 60), session(380, 70), session(360, 80), session(340, 90)]
    expect(projectGoal(old, 100, NOW)).toEqual({ kind: 'tooFew' })

    // A high-rep day (no 1RM) is a gap, not a fall to zero.
    const withGap = [
      session(28, 86),
      session(21, 87),
      session(17, 0),
      session(14, 88),
      session(0, 90),
    ]
    expect(projectGoal(withGap, 100, NOW).kind).toBe('date')
  })

  it('never names a date already gone', () => {
    // The line is already above the goal, which no session reached yet.
    const sessions = [session(40, 80), session(30, 90), session(20, 96), session(10, 99)]

    const projection = projectGoal(sessions, 100, NOW)

    expect(projection).toEqual({ kind: 'date', at: NOW })
  })
})

describe('goalProgress', () => {
  const goal = { targetKg: 100, startKg: 80, createdAt: NOW - 60 * DAY }

  it('measures the way from where the goal started', () => {
    const progress = goalProgress(goal, [session(30, 85), session(0, 90)], NOW)

    expect(progress).toMatchObject({ currentKg: 90, fraction: 0.5, reachedAt: null })
    expect(progress.projection).toEqual({ kind: 'tooFew' })
  })

  it('uses the best so far, not the last session', () => {
    const progress = goalProgress(goal, [session(30, 95), session(0, 90)], NOW)

    expect(progress).toMatchObject({ currentKg: 95, fraction: 0.75 })
  })

  it('is reached on the first session that got there, with no forecast left', () => {
    const sessions = [session(0, 104), session(20, 100), session(40, 90)]

    expect(goalProgress(goal, sessions, NOW)).toEqual({
      currentKg: 104,
      fraction: 1,
      reachedAt: NOW - 20 * DAY,
      projection: null,
    })
  })

  it('stays between 0 and 1', () => {
    // Nothing done since: under the starting point is still 0.
    expect(goalProgress(goal, [session(0, 70)], NOW).fraction).toBe(0)
    expect(goalProgress(goal, [], NOW)).toMatchObject({ currentKg: 0, fraction: 0 })
  })
})

describe('setting a goal', () => {
  it('suggests the next round number at least 5% up', () => {
    expect(suggestGoalKg(92.3)).toBe(100)
    expect(suggestGoalKg(100)).toBe(105)
    // Never done: a small first goal.
    expect(suggestGoalKg(0)).toBe(2.5)
  })

  it('the smallest goal is one step above the best', () => {
    expect(minGoalKg(92.3)).toBe(92.5)
    expect(minGoalKg(92.5)).toBe(95)
  })

  it('starts from the best so far', () => {
    expect(bestOneRepMax([session(0, 90), session(9, 93)])).toBe(93)
    expect(newGoal(100, 93, NOW)).toEqual({ targetKg: 100, startKg: 93, createdAt: NOW })
    // Out of range is brought back.
    expect(newGoal(99_999, 93, NOW).targetKg).toBe(1000)
  })
})
